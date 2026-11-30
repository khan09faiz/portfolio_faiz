/**
 * SkillsConstellation — the "Neural Ink Constellation".
 *
 * Skills as a 3D network, drawn like ink on paper:
 *   - each category is a hub (a brushed ring) on a tilted orbit
 *   - its skills hang around it like stars
 *   - a thin ink thread joins two skills ONLY if a real project or role used
 *     both (see lib/skills-graph.ts) — so the picture is evidence, not decoration
 *   - vermillion "signals" travel those threads like activations in a network
 *
 * Hover a star to light up everything it connects to; the side panel (owned by
 * SkillsSection) says where it was used. Clicking a category flies the camera
 * to that cluster.
 *
 * Loaded only via next/dynamic from SkillsSection — never import this from a
 * barrel (AGENTS.md §5: that drags three.js into the initial bundle).
 */

'use client'

import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { SkillGraph } from '@/lib/skills-graph'

const SUMI = '#1A1816'
const VERMILLION = '#BF2A22'

interface Props {
  graph: SkillGraph
  active: string | null
  focusCategory: string | null
  onHover: (skill: string | null) => void
  onSelect: (skill: string) => void
  running: boolean
  reducedMotion: boolean
}

interface Layout {
  hubs: Map<string, THREE.Vector3>
  stars: Map<string, THREE.Vector3>
  /** Where each discipline's name is drawn (just below its disc). */
  labels: Map<string, THREE.Vector3>
}

/**
 * Hubs on a gently waved ring. Each hub's skills lie on a flat sunflower
 * (phyllotaxis) disc that FACES OUTWARD — so when the camera flies to a
 * cluster and looks back through it, every star is spread across the view
 * instead of stacking in depth, and their labels do not collide.
 */
function computeLayout(graph: SkillGraph): Layout {
  const hubs = new Map<string, THREE.Vector3>()
  const stars = new Map<string, THREE.Vector3>()
  const labels = new Map<string, THREE.Vector3>()
  const n = graph.categories.length
  const R = 4.2
  const GOLDEN = Math.PI * (3 - Math.sqrt(5))
  const up = new THREE.Vector3(0, 1, 0)

  graph.categories.forEach((cat, i) => {
    const a = (i / n) * Math.PI * 2 + Math.PI / 4
    const hub = new THREE.Vector3(Math.cos(a) * R, Math.sin(a * 2) * 0.55, Math.sin(a) * R)
    hubs.set(cat.name, hub)

    const outward = hub.clone().setY(0).normalize()
    const tangent = new THREE.Vector3(-outward.z, 0, outward.x)
    let maxR = 0
    cat.skills.forEach((skill, j) => {
      const r = 0.62 * Math.sqrt(j + 0.7)
      const t = j * GOLDEN
      maxR = Math.max(maxR, r)
      stars.set(
        skill,
        hub
          .clone()
          .addScaledVector(tangent, Math.cos(t) * r * 1.15)
          .addScaledVector(up, Math.sin(t) * r * 0.85)
          .addScaledVector(outward, 0.3)
      )
    })
    // Discipline name sits just below its disc, never on top of a star.
    labels.set(cat.name, hub.clone().addScaledVector(up, -(maxR * 0.85 + 0.55)).addScaledVector(outward, 0.3))
 })

  return { hubs, stars, labels }
}

function segmentsGeometry(pairs: Array<[THREE.Vector3, THREE.Vector3]>) {
  const arr = new Float32Array(pairs.length * 6)
  pairs.forEach(([a, b], i) => {
    arr.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3))
  return g
}

/** Signals travelling along co-usage threads. */
function Signals({
  paths,
  reducedMotion,
}: {
  paths: Array<[THREE.Vector3, THREE.Vector3]>
  reducedMotion: boolean
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const count = Math.min(36, paths.length * 2)
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        path: paths[(i * 7) % paths.length],
        phase: (i * 0.137) % 1,
        speed: 0.12 + ((i * 31) % 10) / 70,
      })),
    [paths, count]
  )
  const tmp = useMemo(() => new THREE.Object3D(), [])

  useFrame(({ clock }) => {
    const mesh = ref.current
    if (!mesh || reducedMotion) return
    const t = clock.getElapsedTime()
    seeds.forEach((s, i) => {
      const k = (t * s.speed + s.phase) % 1
      tmp.position.lerpVectors(s.path[0], s.path[1], k)
      // Swell in the middle of the journey, vanish at the ends.
      tmp.scale.setScalar(Math.sin(k * Math.PI) * 1.2 + 0.05)
      tmp.updateMatrix()
      mesh.setMatrixAt(i, tmp.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })

  if (!count || reducedMotion) return null
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]}>
      <sphereGeometry args={[0.035, 8, 8]} />
      <meshBasicMaterial color={VERMILLION} transparent opacity={0.85} />
    </instancedMesh>
  )
}

/** Flies the orbit target toward a focused hub, back to centre when cleared. */
function CameraRig({
  focus,
  group,
}: {
  focus: THREE.Vector3 | null
  group: React.RefObject<THREE.Group | null>
}) {
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null
  const camera = useThree((s) => s.camera)
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height))
  const goal = useMemo(() => new THREE.Vector3(), [])
  const camGoal = useMemo(() => new THREE.Vector3(), [])

  // The ring is ~9 units wide; a portrait phone canvas needs the camera much
  // further back to fit it horizontally (vertical FOV is fixed).
  const overview = aspect < 1 ? 11.5 / Math.max(aspect, 0.55) : 11.5

  useFrame((_, delta) => {
    if (!controls) return
    const k = 1 - Math.pow(0.02, delta)
    if (focus && group.current) {
      goal.copy(focus).applyMatrix4(group.current.matrixWorld)
      // Stand a fixed distance OUTSIDE the cluster, looking back through it:
      // close enough that its labels are the readable ones, far enough that
      // the whole cluster (and its labels) stays in frame.
      const standOff = aspect < 1 ? 9 : 6.8
      camGoal
        .copy(goal)
        .setY(0)
        .normalize()
        .multiplyScalar(goal.length() + standOff)
        .setY(goal.y + 2.4)
    } else {
      goal.set(0, 0, 0)
      camGoal.copy(camera.position).setLength(overview)
    }
    controls.target.lerp(goal, k)
    camera.position.lerp(camGoal, k * 0.9)
    controls.update()
  })
  return null
}

function Scene({ graph, active, focusCategory, onHover, onSelect, reducedMotion }: Props) {
  const group = useRef<THREE.Group>(null)
  const layout = useMemo(() => computeLayout(graph), [graph])

  const neighbours = useMemo(() => {
    const map = new Map<string, Set<string>>()
    for (const e of graph.edges) {
      if (!map.has(e.a)) map.set(e.a, new Set())
      if (!map.has(e.b)) map.set(e.b, new Set())
      map.get(e.a)!.add(e.b)
      map.get(e.b)!.add(e.a)
    }
    return map
  }, [graph])

  const spokes = useMemo(
    () =>
      segmentsGeometry(
        graph.nodes.map((n) => [layout.hubs.get(n.category)!, layout.stars.get(n.id)!])
      ),
    [graph, layout]
  )

  const coUsePairs = useMemo(
    () =>
      graph.edges.map(
        (e) => [layout.stars.get(e.a)!, layout.stars.get(e.b)!] as [THREE.Vector3, THREE.Vector3]
      ),
    [graph, layout]
  )
  const threads = useMemo(() => segmentsGeometry(coUsePairs), [coUsePairs])

  const highlight = useMemo(() => {
    if (!active) return null
    const pairs = graph.edges
      .filter((e) => e.a === active || e.b === active)
      .map((e) => [layout.stars.get(e.a)!, layout.stars.get(e.b)!] as [THREE.Vector3, THREE.Vector3])
    const node = graph.nodes.find((n) => n.id === active)
    if (node) pairs.push([layout.hubs.get(node.category)!, layout.stars.get(active)!])
    return segmentsGeometry(pairs)
  }, [active, graph, layout])

  useEffect(() => () => spokes.dispose(), [spokes])
  useEffect(() => () => threads.dispose(), [threads])
  useEffect(() => () => highlight?.dispose(), [highlight])

  useFrame((_, delta) => {
    if (!group.current || reducedMotion || active || focusCategory) return
    group.current.rotation.y += delta * 0.07
  })

  const focusVec = focusCategory ? layout.hubs.get(focusCategory) ?? null : null
  const related = active ? neighbours.get(active) : null

  return (
    <>
      <group ref={group}>
        <lineSegments geometry={spokes}>
          <lineBasicMaterial color={SUMI} transparent opacity={active ? 0.06 : 0.22} />
        </lineSegments>
        <lineSegments geometry={threads}>
          <lineBasicMaterial color={SUMI} transparent opacity={active ? 0.04 : 0.12} />
        </lineSegments>
        {highlight && (
          <lineSegments geometry={highlight}>
            <lineBasicMaterial color={VERMILLION} transparent opacity={0.95} />
          </lineSegments>
        )}

        <Signals paths={coUsePairs} reducedMotion={reducedMotion} />

        {graph.categories.map((cat) => {
          const p = layout.hubs.get(cat.name)!
          const dim = focusCategory && focusCategory !== cat.name
          return (
            <group key={cat.name} position={p}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.32, 0.025, 8, 48]} />
                <meshBasicMaterial color={cat.color} transparent opacity={dim ? 0.3 : 1} />
              </mesh>
              <mesh>
                <sphereGeometry args={[0.13, 16, 16]} />
                <meshBasicMaterial color={cat.color} transparent opacity={dim ? 0.3 : 1} />
              </mesh>
            </group>
          )
        })}

        {/* Discipline names, drawn just below each disc */}
        {graph.categories.map((cat) => {
          const dim = focusCategory && focusCategory !== cat.name
          return (
            <group key={`label-${cat.name}`} position={layout.labels.get(cat.name)!}>
              <Html center distanceFactor={9} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
                <span
                  className="block whitespace-nowrap rounded-md px-2.5 py-1 text-[14px] font-bold text-paper shadow-md transition-opacity duration-300"
                  style={{ background: cat.color, opacity: dim ? 0.3 : 1 }}
                >
                  {cat.name}
                </span>
              </Html>
            </group>
          )
        })}

        {graph.nodes.map((node) => {
          const p = layout.stars.get(node.id)!
          const isActive = active === node.id
          const isRelated = related?.has(node.id) ?? false
          const faded =
            (active && !isActive && !isRelated) ||
            (focusCategory && focusCategory !== node.category && !isActive)
          const r = 0.075 + Math.min(node.usedIn.length, 5) * 0.022
          // Labels on demand: only well-used skills by default, everything in a
          // focused cluster, and the hovered star plus its neighbours.
          const showLabel =
            isActive ||
            isRelated ||
            focusCategory === node.category ||
            (!active && !focusCategory && node.usedIn.length >= 2)

          return (
            <group key={node.id} position={p}>
              <mesh scale={isActive ? 1.7 : isRelated ? 1.25 : 1}>
                <sphereGeometry args={[r, 16, 16]} />
                <meshBasicMaterial
                  color={isActive ? VERMILLION : node.color}
                  transparent
                  opacity={faded ? 0.2 : 1}
                />
              </mesh>
              {/* Generous invisible hit target — the visible stars are tiny. */}
              <mesh
                onPointerOver={(e) => {
                  e.stopPropagation()
                  onHover(node.id)
                  document.body.style.cursor = 'pointer'
                }}
                onPointerOut={() => {
                  onHover(null)
                  document.body.style.cursor = ''
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  onSelect(node.id)
                }}
              >
                <sphereGeometry args={[0.24, 8, 8]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
              <Html
                center
                distanceFactor={8}
                zIndexRange={[20, 0]}
                style={{ pointerEvents: 'none' }}
              >
                {/* A solid paper pill, not bare text: legible over threads and
                    stars, and its border carries the category colour. */}
                <span
                  className="mt-8 block whitespace-nowrap rounded-full border px-2 py-0.5 text-[12px] font-semibold shadow-sm transition-all duration-300"
                  style={{
                    color: isActive ? '#FDFCFA' : SUMI,
                    background: isActive ? VERMILLION : 'rgba(253,252,250,0.94)',
                    borderColor: isActive ? VERMILLION : node.color,
                    opacity: !showLabel ? 0 : faded ? 0.12 : 1,
                    transform: `scale(${isActive ? 1.15 : 1})`,
                  }}
                >
                  {node.id}
                  {isActive && node.usedIn.length > 0 && (
                    <span className="ml-1 font-mono text-[10px] opacity-80">×{node.usedIn.length}</span>
                  )}
                </span>
              </Html>
            </group>
          )
        })}
      </group>

      <CameraRig focus={focusVec} group={group} />
    </>
  )
}

export function SkillsConstellation(props: Props) {
  useEffect(() => () => {
    document.body.style.cursor = ''
  }, [])

  return (
    <Canvas
      camera={{ position: [0, 4, 10.8], fov: 50 }}
      frameloop={props.running ? 'always' : 'never'}
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', stencil: false }}
      style={{ background: 'transparent', touchAction: 'pan-y' }}
      className="cursor-grab active:cursor-grabbing"
      onPointerMissed={() => props.onHover(null)}
    >
      <Scene {...props} />
      <OrbitControls
        makeDefault
        enableZoom={false}
        enablePan={false}
        rotateSpeed={0.55}
        enableDamping
        dampingFactor={0.08}
        minPolarAngle={Math.PI * 0.2}
        maxPolarAngle={Math.PI * 0.75}
      />
    </Canvas>
  )
}
