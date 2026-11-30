/**
 * BugSlayer — the Dojo mini-game (chapter 06).
 *
 * Endless: bugs arc up from the bottom; swipe (mouse or finger) to cut them.
 * Every 10 points the level rises — faster arcs, more bugs at once, smaller
 * targets, more PROD DB decoys. Five escapes or one cut PROD DB ends the run.
 *
 * Incentives: combo multipliers (×2 at 3 quick cuts, ×3 at 6), power-ups
 * (☕ coffee +1 life, golden bug +5, ⚡ hotfix slow-motion), badges at 25 / 60 /
 * 120, a personal best, and the public leaderboard.
 *
 * One <canvas>, one rAF loop, no React state per frame: the game lives in a
 * ref and React re-renders only on start / end / submit.
 */

'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Bug, Linkedin, Play, RotateCcw, Send, Trophy } from 'lucide-react'
import { SITE_CONFIG } from '@/lib/constants'
import type { PublicScore } from '@/lib/dojo'
import { BADGES, badgeFor } from './badges'

const BUG_NAMES = [
  'NullPointer', 'OOM', 'flaky test', 'race cond.', 'off-by-one', 'CORS', 'memory leak', 'NaN loss',
  'deadlock', 'undefined', '404', 'segfault', 'stale cache', 'merge conflict', 'timeout', 'overfit',
]
const LIVES = 5
const MAX_LIVES = 7
const BEST_KEY = 'faiz-dojo-best'
const POINTS_PER_LEVEL = 10



type Kind = 'bug' | 'prod' | 'coffee' | 'gold' | 'hotfix'

interface Thing {
  kind: Kind
  x: number
  y: number
  vx: number
  vy: number
  r: number
  rot: number
  vr: number
  label: string
  cut: boolean
  nx: number
  ny: number
  t: number
  g: number
}

type Phase = 'idle' | 'playing' | 'over'

/** Difficulty knobs for a level. */
function difficulty(level: number) {
  const l = level - 1
  return {
    spawnEvery: Math.max(0.3, 1.05 - l * 0.08),
    speed: 1 + l * 0.065,
    multi: Math.min(0.6, l * 0.08),
    prod: Math.min(0.18, 0.03 + l * 0.015),
    size: Math.max(0.72, 1 - l * 0.028),
  }
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const len = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

export function BugSlayer({ onLeaderboard }: { onLeaderboard?: (top: PublicScore[]) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [result, setResult] = useState({ score: 0, level: 1, best: 0, reason: '' })
  const ticket = useRef<string | null>(null)

  // Submission form
  const [form, setForm] = useState({ name: '', role: '' })
  const [submit, setSubmit] = useState<{ state: 'idle' | 'sending' | 'done' | 'error'; msg?: string; rank?: number }>({
    state: 'idle',
  })

  const game = useRef({
    things: [] as Thing[],
    splats: [] as Array<{ x: number; y: number; r: number; life: number; color: string }>,
    trail: [] as Array<{ x: number; y: number; t: number }>,
    popups: [] as Array<{ x: number; y: number; text: string; life: number; color: string }>,
    banner: null as null | { text: string; sub: string; life: number },
    score: 0,
    lives: LIVES,
    level: 1,
    combo: 0,
    lastCut: 0,
    spawnIn: 0,
    slowUntil: 0,
    w: 800,
    h: 480,
    down: false,
    phase: 'idle' as Phase,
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
    setResult({ score: g.score, level: g.level, best, reason })
    setSubmit({ state: 'idle' })
    setPhase('over')
  }, [])

  const start = () => {
    const g = game.current
    Object.assign(g, {
      things: [],
      splats: [],
      trail: [],
      popups: [],
      banner: { text: 'Level 1', sub: 'cut every bug', life: 1.4 },
      score: 0,
      lives: LIVES,
      level: 1,
      combo: 0,
      spawnIn: 0.5,
      slowUntil: 0,
      phase: 'playing' as Phase,
    })
    // A signed ticket from the server, so the score can be submitted later.
    ticket.current = null
    fetch('/api/dojo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'start' }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        ticket.current = d?.ticket ?? null
      })
      .catch(() => {
        ticket.current = null
      })
    setPhase('playing')
  }

  // Canvas size at device pixel ratio.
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

  // Game loop.
  useEffect(() => {
    if (phase !== 'playing') return
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    const g = game.current
    let frame = 0
    let last = performance.now()

    const spawn = () => {
      const d = difficulty(g.level)
      const roll = Math.random()
      let kind: Kind = 'bug'
      if (roll < d.prod) kind = 'prod'
      else if (g.level >= 2 && roll < d.prod + 0.035 && g.lives < MAX_LIVES) kind = 'coffee'
      else if (roll < d.prod + 0.085) kind = 'gold'
      else if (g.level >= 3 && roll < d.prod + 0.115) kind = 'hotfix'

      const x = g.w * (0.15 + Math.random() * 0.7)
      const gravity = g.h * 1.25 * d.speed * d.speed
      const base = kind === 'prod' ? 30 : kind === 'bug' ? 24 + Math.random() * 6 : 22
      g.things.push({
        kind,
        x,
        y: g.h + 30,
        vx: (g.w / 2 - x) * (0.25 + Math.random() * 0.35) * d.speed,
        vy: -(g.h * (1.05 + Math.random() * 0.35)) * d.speed,
        r: base * (kind === 'bug' ? d.size : 1),
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 3,
        label: kind === 'bug' ? BUG_NAMES[(Math.random() * BUG_NAMES.length) | 0] : '',
        cut: false,
        nx: 0,
        ny: 0,
        t: 0,
        g: gravity,
      })
    }

    const beetle = (t: Thing, body: string, stripe: string) => {
      ctx.strokeStyle = body
      ctx.lineWidth = 2.2
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath()
        ctx.moveTo(-t.r * 0.5, i * t.r * 0.35)
        ctx.lineTo(-t.r * 1.05, i * t.r * 0.55 - 4)
        ctx.moveTo(t.r * 0.5, i * t.r * 0.35)
        ctx.lineTo(t.r * 1.05, i * t.r * 0.55 - 4)
        ctx.stroke()
      }
      ctx.fillStyle = body
      ctx.beginPath()
      ctx.ellipse(0, 4, t.r * 0.62, t.r * 0.78, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(0, -t.r * 0.72, t.r * 0.32, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = stripe
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(0, -t.r * 0.1)
      ctx.lineTo(0, t.r * 0.75)
      ctx.stroke()
    }

    const draw = (t: Thing) => {
      ctx.save()
      ctx.translate(t.x, t.y)
      ctx.rotate(t.rot)
      if (t.kind === 'bug') beetle(t, '#1A1816', '#BF2A22')
      else if (t.kind === 'gold') {
        ctx.shadowColor = 'rgba(212,160,23,0.8)'
        ctx.shadowBlur = 14
        beetle(t, '#C9971C', '#FFF3C4')
      } else if (t.kind === 'prod') {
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
        // Power-up token: a paper disc with an icon.
        ctx.rotate(-t.rot)
        ctx.fillStyle = t.kind === 'coffee' ? '#5C3A21' : '#274A78'
        ctx.beginPath()
        ctx.arc(0, 0, t.r, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#FDFCFA'
        ctx.font = `${Math.round(t.r * 1.1)}px system-ui, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(t.kind === 'coffee' ? '☕' : '⚡', 0, 2)
      }
      ctx.restore()
      if (t.kind === 'bug') {
        ctx.fillStyle = 'rgba(26,24,22,0.75)'
        ctx.font = '600 11px ui-monospace, monospace'
        ctx.textAlign = 'center'
        ctx.fillText(t.label, t.x, t.y + t.r + 16)
      }
    }

    const halves = (t: Thing) => {
      const off = t.t * 90
      const color = t.kind === 'prod' ? '#F4EEE2' : t.kind === 'gold' ? '#C9971C' : t.kind === 'coffee' ? '#5C3A21' : t.kind === 'hotfix' ? '#274A78' : '#1A1816'
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.globalAlpha = Math.max(0, 1 - t.t * 1.1)
        ctx.translate(t.x + t.nx * off * side, t.y + t.ny * off * side)
        ctx.rotate(t.rot + side * t.t * 2)
        ctx.beginPath()
        ctx.rect(side < 0 ? -t.r * 1.2 : 0, -t.r * 1.2, t.r * 1.2, t.r * 2.4)
        ctx.clip()
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.ellipse(0, 4, t.r * 0.7, t.r * 0.8, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    }

    const pop = (x: number, y: number, text: string, color = 'rgba(191,42,34,1)') =>
      g.popups.push({ x, y, text, life: 1, color })

    const tick = (now: number) => {
      if (g.phase !== 'playing') return
      const realDt = Math.min(0.033, (now - last) / 1000)
      last = now
      const slow = now < g.slowUntil
      const dt = realDt * (slow ? 0.45 : 1)
      const d = difficulty(g.level)

      g.spawnIn -= dt
      if (g.spawnIn <= 0) {
        spawn()
        if (Math.random() < d.multi) spawn()
        if (g.level >= 6 && Math.random() < d.multi / 2) spawn()
        g.spawnIn = d.spawnEvery
      }

      for (const t of g.things) {
        t.vy += t.g * dt
        if (t.cut) {
          t.t += realDt
          t.y += t.vy * dt * 0.6
          continue
        }
        t.x += t.vx * dt
        t.y += t.vy * dt
        t.rot += t.vr * dt
      }

      g.things = g.things.filter((t) => {
        if (t.cut) return t.t < 1
        if (t.vy > 0 && t.y > g.h + 40) {
          if (t.kind === 'bug' || t.kind === 'gold') {
            g.lives -= 1
            g.combo = 0
            pop(t.x, g.h - 30, 'escaped!')
            if (g.lives <= 0) end('Too many bugs reached production.')
          }
          return false
        }
        return true
      })
      if (g.phase !== 'playing') return

      // Blade: every segment of the live trail cuts.
      const trail = g.trail
      while (trail.length && now - trail[0].t > 140) trail.shift()
      for (let s = 1; g.down && s < trail.length; s++) {
        const a = trail[s - 1]
        const b = trail[s]
        const len = Math.hypot(b.x - a.x, b.y - a.y)
        if (len <= 4) continue
        for (const t of g.things) {
          if (t.cut || segDist(t.x, t.y, a.x, a.y, b.x, b.y) > t.r) continue
          t.cut = true
          t.vy = Math.min(t.vy, 0) * 0.3
          t.nx = -(b.y - a.y) / len
          t.ny = (b.x - a.x) / len
          const splatColor = t.kind === 'prod' ? 'rgba(191,42,34,' : t.kind === 'gold' ? 'rgba(201,151,28,' : 'rgba(26,24,22,'
          g.splats.push({ x: t.x, y: t.y, r: t.r * (1.6 + Math.random()), life: 1, color: splatColor })

          if (t.kind === 'prod') {
            end('You cut the PROD DB. Rollback!')
            return
          }
          if (t.kind === 'coffee') {
            g.lives = Math.min(MAX_LIVES, g.lives + 1)
            pop(t.x, t.y - 28, '+1 life', 'rgba(92,58,33,1)')
            continue
          }
          if (t.kind === 'hotfix') {
            g.slowUntil = now + 4000
            pop(t.x, t.y - 28, 'hotfix: slow-mo', 'rgba(39,74,120,1)')
            continue
          }
          g.combo = now - g.lastCut < 450 ? g.combo + 1 : 1
          g.lastCut = now
          const mult = g.combo >= 6 ? 3 : g.combo >= 3 ? 2 : 1
          const gain = (t.kind === 'gold' ? 5 : 1) * mult
          g.score += gain
          if (t.kind === 'gold') pop(t.x, t.y - 28, `golden +${gain}`, 'rgba(184,134,11,1)')
          else if (mult > 1) pop(t.x, t.y - 28, `combo ×${mult}`)

          const lvl = 1 + Math.floor(g.score / POINTS_PER_LEVEL)
          if (lvl > g.level) {
            g.level = lvl
            const tips = ['faster arcs', 'more bugs at once', 'smaller targets', 'more PROD DB decoys']
            g.banner = { text: `Level ${lvl}`, sub: tips[(lvl - 2) % tips.length], life: 1.6 }
          }
          const badge = BADGES.find((bd) => g.score >= bd.at && g.score - gain < bd.at)
          if (badge) g.popups.push({ x: g.w / 2, y: g.h * 0.32, text: `★ ${badge.name}`, life: 1.6, color: badge.color })
        }
      }

      // ---- draw
      ctx.clearRect(0, 0, g.w, g.h)
      if (slow) {
        ctx.fillStyle = 'rgba(39,74,120,0.06)'
        ctx.fillRect(0, 0, g.w, g.h)
      }

      for (const s of g.splats) {
        s.life -= realDt * 0.35
        ctx.fillStyle = `${s.color}${0.3 * s.life})`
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

      for (const t of g.things) (t.cut ? halves : draw)(t)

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
        p.life -= realDt * 1.1
        p.y -= realDt * 40
        ctx.globalAlpha = Math.max(0, p.life)
        ctx.fillStyle = p.color
        ctx.font = 'bold 15px ui-monospace, monospace'
        ctx.textAlign = 'center'
        ctx.fillText(p.text, p.x, p.y)
        ctx.globalAlpha = 1
      }
      g.popups = g.popups.filter((p) => p.life > 0)

      if (g.banner) {
        g.banner.life -= realDt
        const a = Math.min(1, g.banner.life * 2)
        ctx.globalAlpha = Math.max(0, a)
        ctx.fillStyle = '#BF2A22'
        ctx.font = 'bold 34px ui-sans-serif, system-ui'
        ctx.textAlign = 'center'
        ctx.fillText(g.banner.text, g.w / 2, g.h * 0.45)
        ctx.fillStyle = '#1A1816'
        ctx.font = '600 13px ui-monospace, monospace'
        ctx.fillText(g.banner.sub, g.w / 2, g.h * 0.45 + 24)
        ctx.globalAlpha = 1
        if (g.banner.life <= 0) g.banner = null
      }

      // HUD
      ctx.fillStyle = '#1A1816'
      ctx.font = 'bold 22px ui-sans-serif, system-ui'
      ctx.textAlign = 'left'
      ctx.fillText(String(g.score), 18, 34)
      ctx.font = '600 11px ui-monospace, monospace'
      ctx.fillText(`LEVEL ${g.level}${g.combo >= 3 ? `  ·  COMBO ×${g.combo >= 6 ? 3 : 2}` : ''}${slow ? '  ·  SLOW-MO' : ''}`, 18, 50)
      ctx.textAlign = 'right'
      for (let i = 0; i < Math.max(LIVES, g.lives); i++) {
        ctx.fillStyle = i < g.lives ? '#BF2A22' : 'rgba(26,24,22,0.15)'
        ctx.fillRect(g.w - 18 - (i + 1) * 16, 24, 11, 11)
      }

      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [phase, end])

  const point = (e: React.PointerEvent) => {
    const box = canvasRef.current!.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top, t: performance.now() }
  }

  const sendScore = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ticket.current) {
      setSubmit({ state: 'error', msg: 'The leaderboard is offline right now.' })
      return
    }
    setSubmit({ state: 'sending' })
    try {
      const res = await fetch('/api/dojo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'submit', ticket: ticket.current, score: result.score, level: result.level, ...form }),
      })
      const data = await res.json()
      if (!res.ok) {
        setSubmit({ state: 'error', msg: data.error ?? 'Could not submit.' })
        return
      }
      ticket.current = null
      setSubmit({ state: 'done', rank: data.rank })
      onLeaderboard?.(data.top)
    } catch {
      setSubmit({ state: 'error', msg: 'Network error — try again.' })
    }
  }

  const badge = badgeFor(result.score)
  const next = BADGES.find((b) => result.score < b.at)
  const field = 'w-full rounded-lg border border-sumi/15 bg-paper px-3 py-2 text-sm text-sumi placeholder:text-muted focus:border-vermillion'

  return (
    <div
      ref={wrapRef}
      className="relative h-[480px] select-none overflow-hidden rounded-2xl border border-sumi/10 bg-paper-raised sm:h-[540px]"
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
        <div data-lenis-prevent className="absolute inset-0 flex flex-col items-center justify-center overflow-y-auto bg-paper-raised/90 p-5 text-center backdrop-blur-[1px]">
          {phase === 'idle' ? (
            <>
              <Bug className="mb-3 h-8 w-8 text-vermillion" />
              <h3 className="text-2xl font-bold text-sumi">Bug Slayer</h3>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                Swipe to cut bugs before they reach production. It gets faster every level. Five escapes and you&apos;re out —{' '}
                <span className="font-semibold text-vermillion">never cut the PROD DB.</span>
              </p>
              <ul className="mt-4 flex flex-wrap justify-center gap-2 text-xs text-sumi/80">
                <li className="rounded-full border border-sumi/10 bg-paper px-2.5 py-1">☕ +1 life</li>
                <li className="rounded-full border border-sumi/10 bg-paper px-2.5 py-1">🪲 golden bug +5</li>
                <li className="rounded-full border border-sumi/10 bg-paper px-2.5 py-1">⚡ hotfix slow-mo</li>
                <li className="rounded-full border border-sumi/10 bg-paper px-2.5 py-1">3 quick cuts = ×2</li>
              </ul>
            </>
          ) : (
            <div className="w-full max-w-sm">
              <Trophy className="mx-auto mb-2 h-7 w-7 text-vermillion" />
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-vermillion">{result.reason}</p>
              <p className="mt-1 text-5xl font-black text-sumi">{result.score}</p>
              <p className="text-sm text-muted-foreground">
                level {result.level} · best {result.best}
                {result.score > 0 && result.score >= result.best ? ' — new record!' : ''}
              </p>
              {badge && (
                <p className="mt-2 text-sm font-bold" style={{ color: badge.color }}>
                  ★ {badge.name} earned
                </p>
              )}
              {next && <p className="mt-1 text-xs text-muted">{next.at - result.score} more for the {next.name}</p>}

              {result.score > 0 &&
                (submit.state === 'done' ? (
                  <p className="mt-4 rounded-lg bg-green-700/10 px-3 py-2 text-sm text-green-800">
                    You&apos;re #{submit.rank} on the leaderboard.
                  </p>
                ) : (
                  <form onSubmit={sendScore} className="mt-4 space-y-2 text-left">
                    <input
                      required
                      maxLength={20}
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Name for the leaderboard *"
                      aria-label="Name for the leaderboard"
                      className={field}
                    />
                    <input
                      maxLength={60}
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value })}
                      placeholder="Your role (optional) — e.g. Recruiter at Acme"
                      aria-label="Your role (optional)"
                      className={field}
                    />
                    <p className="text-[11px] leading-snug text-muted">
                      Only your <strong>name and score</strong> are public. Your role is seen only by Faiz.
                    </p>
                    {submit.state === 'error' && <p className="text-xs font-semibold text-vermillion">{submit.msg}</p>}
                    <button
                      type="submit"
                      disabled={submit.state === 'sending'}
                      className="press-ink inline-flex w-full items-center justify-center gap-2 rounded-lg bg-vermillion px-4 py-2.5 text-sm font-semibold text-paper hover:bg-sumi disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" /> {submit.state === 'sending' ? 'Submitting…' : 'Add me to the leaderboard'}
                    </button>
                  </form>
                ))}

              {/* LinkedIn only lets people send a connection request themselves,
                  signed in on linkedin.com — so this opens the profile, where
                  "Connect" is one click away. */}
              <a
                href={SITE_CONFIG.links.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#0A66C2]/30 bg-[#0A66C2]/[0.06] px-3 py-1.5 text-xs font-semibold text-[#0A66C2] transition-colors hover:bg-[#0A66C2] hover:text-white"
              >
                <Linkedin className="h-3.5 w-3.5" /> Connect with Faiz on LinkedIn
              </a>
            </div>
          )}
          <button
            type="button"
            onClick={start}
            className="press-ink mt-5 inline-flex items-center gap-2 rounded-lg bg-sumi px-5 py-3 text-sm font-semibold text-paper transition-colors hover:bg-vermillion"
          >
            {phase === 'idle' ? <Play className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
            {phase === 'idle' ? 'Draw your blade' : 'Play again'}
          </button>
        </div>
      )}
    </div>
  )
}
