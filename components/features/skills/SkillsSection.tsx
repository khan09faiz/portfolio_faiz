/**
 * SkillsSection — chapter 03 (Skills).
 *
 * The 3D "Neural Ink Constellation" on the left, a reading panel on the right.
 * The panel is not decoration: it is the complete, plain-text skill list (so the
 * content is crawlable, screen-reader friendly, and still there if WebGL is
 * unavailable) and it narrates whatever the visitor is pointing at.
 *
 * PERFORMANCE — three / fiber / drei live in their own chunk (ssr:false) and are
 * only fetched once the section is near the viewport. The render loop is paused
 * whenever the canvas scrolls out of view.
 */

'use client'

import dynamic from 'next/dynamic'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Crosshair, Pause, Play, RotateCcw } from 'lucide-react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { buildSkillGraph } from '@/lib/skills-graph'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'
import type { Project, SkillCategory, TimelineItem } from '@/lib/types'

const SkillsConstellation = dynamic(
  () => import('./SkillsConstellation').then((m) => ({ default: m.SkillsConstellation })),
  { ssr: false, loading: () => <CanvasPlaceholder /> }
)

function CanvasPlaceholder() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <span className="font-mono text-sm text-muted">Drawing the constellation…</span>
    </div>
  )
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

interface SkillsSectionProps {
  skills: SkillCategory[]
  projects: Project[]
  timeline: TimelineItem[]
}

export function SkillsSection({ skills, projects, timeline }: SkillsSectionProps) {
  const graph = useMemo(() => buildSkillGraph(skills, projects, timeline), [skills, projects, timeline])
  const reducedMotion = useReducedMotion()

  const holderRef = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)
  const [visible, setVisible] = useState(false)
  const [webgl, setWebgl] = useState(true)

  const [hovered, setHovered] = useState<string | null>(null)
  const [pinned, setPinned] = useState<string | null>(null)
  const [focus, setFocus] = useState<string | null>(null)
  const active = hovered ?? pinned

  /*
    Guided tour: while the view is on screen and nobody is interacting, the
    camera visits one discipline at a time so its labels are readable, then
    moves on. Any interaction (grab, hover, pin, picking a category) hands
    control to the visitor; "Play tour" gives it back.

    Starts OFF: the constellation always opens in the reset (overview) view,
    and the tour runs only when the visitor presses "Play tour".
  */
  const [touring, setTouring] = useState(false)
  useEffect(() => {
    if (!touring || !visible || reducedMotion || active) return
    const cats = graph.categories.map((c) => c.name)
    const id = window.setInterval(() => {
      setFocus((f) => cats[(cats.indexOf(f ?? '') + 1) % cats.length])
    }, 4200)
    // Start immediately rather than after the first interval.
    const first = window.setTimeout(() => setFocus((f) => f ?? cats[0]), 600)
    return () => {
      window.clearInterval(id)
      window.clearTimeout(first)
    }
  }, [touring, visible, reducedMotion, active, graph])
  const takeControl = () => setTouring(false)

  useEffect(() => {
    const el = holderRef.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      const t = window.setTimeout(() => {
        setWebgl(hasWebGL())
        setMounted(true)
        setVisible(true)
      }, 0)
      return () => window.clearTimeout(t)
    }
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setWebgl(hasWebGL())
        setMounted(true)
        near.disconnect()
      },
      { rootMargin: '500px 0px' }
    )
    const onScreen = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    near.observe(el)
    onScreen.observe(el)
    return () => {
      near.disconnect()
      onScreen.disconnect()
    }
  }, [])

  const activeNode = active ? graph.nodes.find((n) => n.id === active) : null
  const pairedWith = useMemo(() => {
    if (!active) return []
    return graph.edges
      .filter((e) => e.a === active || e.b === active)
      .sort((x, y) => y.weight - x.weight)
      .slice(0, 6)
      .map((e) => (e.a === active ? e.b : e.a))
  }, [active, graph])

  return (
    <section id="skills" className="section-padding">
      <div className="container">
        <SectionHeader
          chapter="03 · Skills"
          terminalPath="~/skills"
          title="Skill Constellation"
          description="Every thread is real: two skills are joined only when I used them together in a project or role."
        />

        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          {/* The 3D view */}
          <div
            ref={holderRef}
            className="relative h-[420px] overflow-hidden rounded-2xl border border-sumi/10 bg-paper-raised/60 sm:h-[520px]"
            style={{ touchAction: 'pan-y' }}
            onPointerDown={takeControl}
          >
            {mounted && webgl ? (
              <SkillsConstellation
                graph={graph}
                active={active}
                focusCategory={focus}
                onHover={(s) => {
                  if (s) takeControl()
                  setHovered(s)
                }}
                onSelect={(s) => {
                  takeControl()
                  setPinned((p) => (p === s ? null : s))
                }}
                running={visible}
                reducedMotion={reducedMotion}
              />
            ) : mounted ? (
              <div className="flex h-full items-center justify-center p-8 text-center text-sm text-muted">
                3D view needs WebGL. The full skill list is in the panel.
              </div>
            ) : (
              <CanvasPlaceholder />
            )}

            <p className="pointer-events-none absolute bottom-3 left-4 font-mono text-[11px] text-muted">
              drag to orbit · hover a star · click to pin
            </p>

            {/* Tour indicator / control */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setPinned(null)
                setTouring((t) => !t)
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-lg border border-sumi/15 bg-paper-raised/95 px-3 py-1.5 text-xs font-semibold text-sumi shadow-sm hover:border-vermillion hover:text-vermillion"
            >
              {touring ? (
                <>
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-vermillion opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-vermillion" />
                  </span>
                  Touring{focus ? ` · ${focus}` : ''}
                  <Pause className="h-3 w-3" />
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" />
                  Play tour
                </>
              )}
            </button>

            {!touring && (focus || pinned) && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  setFocus(null)
                  setPinned(null)
                }}
                className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-lg border border-sumi/15 bg-paper-raised px-3 py-1.5 text-xs font-semibold text-sumi hover:border-vermillion hover:text-vermillion"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset view
              </button>
            )}
          </div>

          {/* The reading panel */}
          <aside className="flex flex-col gap-4">
            <div className="min-h-[9.5rem] rounded-2xl border border-sumi/10 bg-paper-raised p-4" aria-live="polite">
              {activeNode ? (
                <>
                  <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: activeNode.color }}>
                    {activeNode.category}
                  </p>
                  <h3 className="mt-1 text-xl font-bold text-sumi">{activeNode.id}</h3>
                  {activeNode.usedIn.length > 0 ? (
                    <p className="mt-2 text-sm text-muted-foreground">
                      <span className="font-semibold text-sumi">Used in: </span>
                      {activeNode.usedIn.join(' · ')}
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">Part of my toolkit; not tied to a listed project.</p>
                  )}
                  {pairedWith.length > 0 && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      <span className="font-semibold text-sumi">Paired with: </span>
                      {pairedWith.join(', ')}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold uppercase tracking-wider text-vermillion">How to read it</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Rings are disciplines, stars are skills, and bigger stars have been used in more
                    places. Red sparks run along the threads between skills I&apos;ve combined.
                  </p>
                </>
              )}
            </div>

            <ul className="flex flex-col gap-2">
              {graph.categories.map((cat) => {
                const on = focus === cat.name
                return (
                  <li key={cat.name}>
                    <button
                      type="button"
                      onClick={() => {
                        takeControl()
                        setFocus(on ? null : cat.name)
                      }}
                      aria-pressed={on}
                      className={`w-full rounded-xl border p-3 text-left transition-all ${
                        on ? 'border-vermillion bg-vermillion/5' : 'border-sumi/10 bg-paper-raised hover:border-sumi/30'
                      }`}
                    >
                      <span className="flex items-center gap-2 text-sm font-bold text-sumi">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: cat.color }} />
                        {cat.name}
                        <span className="ml-auto inline-flex items-center gap-1 font-mono text-[11px] font-normal text-muted">
                          {cat.skills.length}
                          <Crosshair className="h-3.5 w-3.5" />
                        </span>
                      </span>
                      <span className="mt-1.5 block text-xs leading-relaxed text-muted-foreground">
                        {cat.skills.map((s, i) => (
                          <span key={s}>
                            <span
                              onMouseEnter={() => setHovered(s)}
                              onMouseLeave={() => setHovered(null)}
                              className={active === s ? 'font-semibold text-vermillion' : ''}
                            >
                              {s}
                            </span>
                            {i < cat.skills.length - 1 ? ', ' : ''}
                          </span>
                        ))}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </aside>
        </div>
      </div>
    </section>
  )
}
