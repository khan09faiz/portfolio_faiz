/**
 * BugSlayer — the Dojo mini-game (chapter 07).
 *
 * Bugs arc up from the bottom of the paper; swipe (mouse or finger) to cut
 * them with a katana stroke. Chain cuts quickly for a combo. Let five bugs
 * escape and the run ends. And never cut the "PROD DB" scroll.
 *
 * One <canvas>, one rAF loop, no React state per frame: the HUD reads from refs
 * and React only re-renders on start/end. The loop runs only while playing and
 * only while the canvas is on screen.
 */

'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Bug, Play, RotateCcw, Trophy } from 'lucide-react'

const BUG_NAMES = [
  'NullPointer', 'OOM', 'flaky test', 'race cond.', 'off-by-one', 'CORS',
  'memory leak', 'NaN loss', 'deadlock', 'undefined', '404', 'segfault',
  'stale cache', 'merge conflict', 'timeout', 'overfit',
]
const ROUND_SECONDS = 45
const LIVES = 5
const BEST_KEY = 'faiz-dojo-best'

interface Thing {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  rot: number
  vr: number
  label: string
  prod: boolean
  cut: boolean
  /** Cut halves drift apart along the cut normal. */
  nx: number
  ny: number
  t: number
}

interface Splat {
  x: number
  y: number
  r: number
  life: number
  red: boolean
}

type Phase = 'idle' | 'playing' | 'over'

/** Distance from point to segment, for blade-vs-bug hits. */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const len = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len))
  const cx = ax + t * dx
  const cy = ay + t * dy
  return Math.hypot(px - cx, py - cy)
}

export function BugSlayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [result, setResult] = useState({ score: 0, best: 0, reason: '' })

  // Mutable game state lives in refs — the loop never re-renders React.
  const game = useRef({
    things: [] as Thing[],
    splats: [] as Splat[],
    trail: [] as Array<{ x: number; y: number; t: number }>,
    score: 0,
    lives: LIVES,
    combo: 0,
    lastCut: 0,
    spawnIn: 0,
    started: 0,
    w: 800,
    h: 480,
    down: false,
    phase: 'idle' as Phase,
    popups: [] as Array<{ x: number; y: number; text: string; life: number }>,
  })

  const end = useCallback((reason: string) => {
    const g = game.current
    if (g.phase !== 'playing') return
    g.phase = 'over'
    let best = 0
    try {
      best = Number(localStorage.getItem(BEST_KEY) ?? 0)
      if (g.score > best) {
        best = g.score
        localStorage.setItem(BEST_KEY, String(best))
      }
    } catch {
      best = Math.max(best, g.score)
    }
    setResult({ score: g.score, best, reason })
    setPhase('over')
  }, [])

  const start = () => {
    const g = game.current
    g.things = []
    g.splats = []
    g.trail = []
    g.popups = []
    g.score = 0
    g.lives = LIVES
    g.combo = 0
    g.spawnIn = 0.4
    g.started = performance.now()
    g.phase = 'playing'
    setPhase('playing')
  }

  // Size the canvas to its box at device pixel ratio.
  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const { width, height } = wrap.getBoundingClientRect()
      const g = game.current
      g.w = Math.max(1, width)
      g.h = Math.max(1, height)
      canvas.width = Math.floor(g.w * dpr)
      canvas.height = Math.floor(g.h * dpr)
      canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [])

  // The game loop — only while playing.
  useEffect(() => {
    if (phase !== 'playing') return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const g = game.current
    let frame = 0
    let last = performance.now()

    const spawn = () => {
      const elapsed = (performance.now() - g.started) / 1000
      const prod = Math.random() < Math.min(0.14, 0.04 + elapsed / 400)
      const x = g.w * (0.15 + Math.random() * 0.7)
      g.things.push({
        x,
        y: g.h + 30,
        vx: (g.w / 2 - x) * (0.25 + Math.random() * 0.35),
        vy: -(g.h * (1.05 + Math.random() * 0.35)),
        r: prod ? 30 : 24 + Math.random() * 6,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 3,
        label: prod ? 'PROD DB' : BUG_NAMES[(Math.random() * BUG_NAMES.length) | 0],
        prod,
        cut: false,
        nx: 0,
        ny: 0,
        t: 0,
      })
    }

    const drawBug = (t: Thing) => {
      ctx.save()
      ctx.translate(t.x, t.y)
      ctx.rotate(t.rot)
      if (t.prod) {
        // A rolled scroll — the thing you must not cut.
        ctx.fillStyle = '#F4EEE2'
        ctx.strokeStyle = '#1A1816'
        ctx.lineWidth = 2
        ctx.fillRect(-t.r, -t.r * 0.55, t.r * 2, t.r * 1.1)
        ctx.strokeRect(-t.r, -t.r * 0.55, t.r * 2, t.r * 1.1)
        ctx.fillStyle = '#1A1816'
        ctx.fillRect(-t.r - 5, -t.r * 0.7, 6, t.r * 1.4)
        ctx.fillRect(t.r - 1, -t.r * 0.7, 6, t.r * 1.4)
        ctx.fillStyle = '#BF2A22'
        ctx.font = 'bold 11px ui-monospace, monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('PROD DB', 0, 0)
      } else {
        // Ink beetle: body, head, six legs.
        ctx.strokeStyle = '#1A1816'
        ctx.lineWidth = 2.2
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath()
          ctx.moveTo(-t.r * 0.5, i * t.r * 0.35)
          ctx.lineTo(-t.r * 1.05, i * t.r * 0.55 - 4)
          ctx.moveTo(t.r * 0.5, i * t.r * 0.35)
          ctx.lineTo(t.r * 1.05, i * t.r * 0.55 - 4)
          ctx.stroke()
        }
        ctx.fillStyle = '#1A1816'
        ctx.beginPath()
        ctx.ellipse(0, 4, t.r * 0.62, t.r * 0.78, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(0, -t.r * 0.72, t.r * 0.32, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#BF2A22'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(0, -t.r * 0.1)
        ctx.lineTo(0, t.r * 0.75)
        ctx.stroke()
      }
      ctx.restore()
      if (!t.prod) {
        ctx.fillStyle = 'rgba(26,24,22,0.75)'
        ctx.font = '600 11px ui-monospace, monospace'
        ctx.textAlign = 'center'
        ctx.fillText(t.label, t.x, t.y + t.r + 16)
      }
    }

    const drawHalves = (t: Thing) => {
      const off = t.t * 90
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.globalAlpha = Math.max(0, 1 - t.t * 1.1)
        ctx.translate(t.x + t.nx * off * side, t.y + t.ny * off * side)
        ctx.rotate(t.rot + side * t.t * 2)
        ctx.beginPath()
        ctx.rect(side < 0 ? -t.r * 1.2 : 0, -t.r * 1.2, t.r * 1.2, t.r * 2.4)
        ctx.clip()
        ctx.fillStyle = t.prod ? '#F4EEE2' : '#1A1816'
        ctx.beginPath()
        ctx.ellipse(0, 4, t.r * 0.62, t.r * 0.78, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    }

    const tick = (now: number) => {
      if (g.phase !== 'playing') return
      const dt = Math.min(0.033, (now - last) / 1000)
      last = now
      const elapsed = (now - g.started) / 1000
      const left = ROUND_SECONDS - elapsed
      if (left <= 0) {
        end('Time! The dojo is clean.')
        return
      }

      // Spawning speeds up over the round.
      g.spawnIn -= dt
      if (g.spawnIn <= 0) {
        spawn()
        if (elapsed > 12 && Math.random() < 0.35) spawn()
        g.spawnIn = Math.max(0.35, 1.0 - elapsed / 60)
      }

      const gravity = g.h * 1.25
      for (const t of g.things) {
        if (t.cut) {
          t.t += dt
          t.vy += gravity * dt
          t.y += t.vy * dt * 0.6
          continue
        }
        t.vy += gravity * dt
        t.x += t.vx * dt
        t.y += t.vy * dt
        t.rot += t.vr * dt
      }

      // Escaped bugs (fell back below the paper, uncut) cost a life.
      g.things = g.things.filter((t) => {
        if (t.cut) return t.t < 1
        if (t.vy > 0 && t.y > g.h + 40) {
          if (!t.prod) {
            g.lives -= 1
            g.combo = 0
            if (g.lives <= 0) end('Too many bugs reached production.')
          }
          return false
        }
        return true
      })

      // Blade — every segment of the live trail cuts. Checking only the newest
      // segment missed bugs when several pointer events arrived in one frame.
      const trail = g.trail
      while (trail.length && now - trail[0].t > 140) trail.shift()
      for (let s = 1; g.down && s < trail.length; s++) {
        const a = trail[s - 1]
        const b = trail[s]
        const speed = Math.hypot(b.x - a.x, b.y - a.y)
        if (speed > 4) {
          for (const t of g.things) {
            if (t.cut || segDist(t.x, t.y, a.x, a.y, b.x, b.y) > t.r) continue
            t.cut = true
            t.vy = Math.min(t.vy, 0) * 0.3
            const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
            t.nx = -(b.y - a.y) / len
            t.ny = (b.x - a.x) / len
            g.splats.push({ x: t.x, y: t.y, r: t.r * (1.6 + Math.random()), life: 1, red: t.prod })
            if (t.prod) {
              end('You cut the PROD DB. Rollback!')
              return
            }
            g.combo = now - g.lastCut < 450 ? g.combo + 1 : 1
            g.lastCut = now
            const gain = g.combo >= 3 ? 2 : 1
            g.score += gain
            if (g.combo >= 3) g.popups.push({ x: t.x, y: t.y - 30, text: `combo ×${g.combo}`, life: 1 })
          }
        }
      }

      // ---- draw ----
      ctx.clearRect(0, 0, g.w, g.h)

      for (const s of g.splats) {
        s.life -= dt * 0.35
        ctx.fillStyle = s.red ? `rgba(191,42,34,${0.5 * s.life})` : `rgba(26,24,22,${0.18 * s.life})`
        ctx.beginPath()
        for (let i = 0; i < 9; i++) {
          const ang = (i / 9) * Math.PI * 2
          const rr = s.r * (0.55 + ((i * 37) % 10) / 20)
          ctx.lineTo(s.x + Math.cos(ang) * rr, s.y + Math.sin(ang) * rr)
        }
        ctx.closePath()
        ctx.fill()
      }
      g.splats = g.splats.filter((s) => s.life > 0)

      for (const t of g.things) (t.cut ? drawHalves : drawBug)(t)

      // Katana trail: tapered vermillion stroke.
      if (trail.length > 1) {
        for (let i = 1; i < trail.length; i++) {
          const p = trail[i - 1]
          const q = trail[i]
          ctx.strokeStyle = `rgba(191,42,34,${i / trail.length})`
          ctx.lineWidth = 1 + (i / trail.length) * 6
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(q.x, q.y)
          ctx.stroke()
        }
      }

      for (const p of g.popups) {
        p.life -= dt * 1.2
        p.y -= dt * 40
        ctx.fillStyle = `rgba(191,42,34,${Math.max(0, p.life)})`
        ctx.font = 'bold 15px ui-monospace, monospace'
        ctx.textAlign = 'center'
        ctx.fillText(p.text, p.x, p.y)
      }
      g.popups = g.popups.filter((p) => p.life > 0)

      // HUD
      ctx.fillStyle = '#1A1816'
      ctx.font = 'bold 22px ui-sans-serif, system-ui'
      ctx.textAlign = 'left'
      ctx.fillText(String(g.score), 18, 34)
      ctx.font = '600 11px ui-monospace, monospace'
      ctx.fillText('BUGS CUT', 18, 50)
      ctx.textAlign = 'right'
      ctx.fillText(`${Math.ceil(left)}s`, g.w - 18, 30)
      for (let i = 0; i < LIVES; i++) {
        ctx.fillStyle = i < g.lives ? '#BF2A22' : 'rgba(26,24,22,0.15)'
        ctx.fillRect(g.w - 18 - (i + 1) * 16, 40, 11, 11)
      }

      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [phase, end])

  // Pointer → blade trail.
  const point = (e: React.PointerEvent) => {
    const box = canvasRef.current!.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top, t: performance.now() }
  }

  return (
    <div
      ref={wrapRef}
      className="relative h-[460px] select-none overflow-hidden rounded-2xl border border-sumi/10 bg-paper-raised sm:h-[520px]"
      style={{ touchAction: phase === 'playing' ? 'none' : 'pan-y' }}
    >
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 h-full w-full ${phase === 'playing' ? 'cursor-crosshair' : ''}`}
        onPointerDown={(e) => {
          if (phase !== 'playing') return
          ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
          game.current.down = true
          game.current.trail = [point(e)]
        }}
        onPointerMove={(e) => {
          if (phase !== 'playing') return
          // Mouse users can slash just by moving; touch needs contact.
          if (e.pointerType === 'mouse') game.current.down = true
          if (game.current.down) game.current.trail.push(point(e))
        }}
        onPointerUp={() => {
          game.current.down = false
        }}
        onPointerLeave={() => {
          game.current.down = false
          game.current.trail = []
        }}
      />

      {phase !== 'playing' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-paper-raised/85 p-6 text-center backdrop-blur-[1px]">
          {phase === 'idle' ? (
            <>
              <Bug className="mb-3 h-8 w-8 text-vermillion" />
              <h3 className="text-2xl font-bold text-sumi">Bug Slayer</h3>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                Bugs are escaping to production. Swipe to cut them down — chain cuts for combos.
                Five escapes and you&apos;re out. <span className="font-semibold text-vermillion">Never cut the PROD DB.</span>
              </p>
            </>
          ) : (
            <>
              <Trophy className="mb-3 h-8 w-8 text-vermillion" />
              <p className="font-mono text-xs uppercase tracking-[0.25em] text-vermillion">{result.reason}</p>
              <p className="mt-2 text-5xl font-black text-sumi">{result.score}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                bugs cut · best {result.best}
                {result.score > 0 && result.score >= result.best ? ' — new record!' : ''}
              </p>
            </>
          )}
          <button
            type="button"
            onClick={start}
            className="press-ink mt-6 inline-flex items-center gap-2 rounded-lg bg-sumi px-5 py-3 text-sm font-semibold text-paper transition-colors hover:bg-vermillion"
          >
            {phase === 'idle' ? <Play className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
            {phase === 'idle' ? 'Draw your blade' : 'Again'}
          </button>
        </div>
      )}
    </div>
  )
}
