/**
 * BugSlayer — the Dojo game (chapter 06). An endless runner with a katana.
 *
 * No levels: SPEED climbs continuously with time and score (×1.0 → ×3.2) —
 * faster arcs, denser spawns, more bugs at once, smaller targets, more PROD
 * DB decoys. Five escapes or one cut PROD DB ends the run.
 *
 * Retention: combo ×2/×3, FEVER (8-chain → double points for 5 s), three
 * random missions per run (+10 each), power-ups (☕ +1 life, golden +5,
 * ⚡ slow-mo), personal best, unlockable blades that persist, daily and
 * all-time leaderboards, near-miss nudges and a shareable challenge link.
 *
 * Portfolio: every blade unlock reveals a fact about Faiz's work, and the end
 * screen offers a project highlight plus LinkedIn / resume / contact.
 *
 * Full screen: pressing play takes the stage full screen (the Fullscreen API
 * where the browser allows it, a fixed full-viewport stage everywhere else,
 * e.g. iPhone Safari). Esc or the minimise button returns.
 *
 * Blades: a toolbar on the stage shows every blade in every phase, so the
 * player can switch mid-run, equip a blade the moment it unlocks, and wear it
 * as the site-wide cursor (lib/blades.ts, read by BrushCursor).
 *
 * One <canvas>, one rAF loop, no React state per frame.
 */

'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight, Bug, Check, LogOut, FileText, Flame, Linkedin, Lock, Mail, Maximize2, Minimize2, MousePointer2, Play, RotateCcw, Send,
  Share2, Target, Trophy,
} from 'lucide-react'
import type { PublicScore } from '@/lib/dojo'
import { SITE_CONFIG } from '@/lib/constants'
import { scrollToId } from '@/lib/scroll'
import { openResumes } from '@/components/walkthrough/ResumePicker'
import { BADGES, badgeFor } from './badges'
import {
  BEST_KEY, BLADE_EVENT, BLADES, readCursorBlade, readGameBlade, setCursorBlade, setGameBlade, type BladeId,
} from '@/lib/blades'

export interface Highlight {
  id: string
  title: string
  fact: string
}

const BUG_NAMES = [
  'NullPointer', 'OOM', 'flaky test', 'race cond.', 'off-by-one', 'CORS', 'memory leak', 'NaN loss',
  'deadlock', 'undefined', '404', 'segfault', 'stale cache', 'merge conflict', 'timeout', 'overfit',
]
const LIVES = 5
const MAX_LIVES = 7
const FEVER_CHAIN = 8
const FEVER_MS = 5000


type StatKey = 'cuts' | 'golds' | 'maxMult' | 'time' | 'coffees' | 'fevers' | 'speed'
const MISSION_POOL: Array<{ key: StatKey; goal: number; text: string }> = [
  { key: 'cuts', goal: 40, text: 'Cut 40 bugs' },
  { key: 'golds', goal: 3, text: 'Cut 3 golden bugs' },
  { key: 'maxMult', goal: 3, text: 'Reach a ×3 combo' },
  { key: 'time', goal: 60, text: 'Survive 60 seconds' },
  { key: 'coffees', goal: 2, text: 'Grab 2 coffees' },
  { key: 'fevers', goal: 1, text: 'Trigger FEVER' },
  { key: 'speed', goal: 2, text: 'Reach speed ×2.0' },
]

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

/** Continuous difficulty — endless-runner style, no discrete levels. */
function speedAt(seconds: number, score: number) {
  return Math.min(3.2, 1 + seconds * 0.011 + score * 0.006)
}
function tuning(speed: number) {
  const s = speed - 1
  return {
    spawnEvery: Math.max(0.2, 0.95 / Math.pow(speed, 1.15)),
    multi: Math.min(0.65, s * 0.35),
    prod: Math.min(0.2, 0.025 + s * 0.07),
    size: Math.max(0.7, 1.06 - s * 0.18),
    arc: Math.pow(speed, 0.7),
  }
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const len = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

const read = (k: string, d: string) => {
  try {
    return localStorage.getItem(k) ?? d
  } catch {
    return d
  }
}
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* private mode */
  }
}

function pickMissions() {
  return [...MISSION_POOL].sort(() => Math.random() - 0.5).slice(0, 3)
}

export function BugSlayer({
  onLeaderboard,
  highlights,
  today,
  challenge,
  autoStart = false,
  heightClass = 'h-[560px] sm:h-[600px]',
}: {
  onLeaderboard?: (top: PublicScore[], today: PublicScore[]) => void
  highlights: Highlight[]
  today: PublicScore[]
  challenge?: number | null
  /** Start a run as soon as the game mounts (arriving via "Play now"). */
  autoStart?: boolean
  heightClass?: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [best, setBest] = useState(0)
  const [blade, setBlade] = useState<BladeId>('ink')
  const [cursorBlade, setCursorBladeState] = useState<BladeId | null>(null)
  const [full, setFull] = useState(false)
  const [missions, setMissions] = useState(pickMissions)
  const [result, setResult] = useState({
    score: 0,
    speed: 1,
    reason: '',
    prevBest: 0,
    missionsDone: 0,
    unlocked: [] as string[],
  })
  const ticket = useRef<string | null>(null)
  const [form, setForm] = useState({ name: '', role: '' })
  const [submit, setSubmit] = useState<{
    state: 'idle' | 'sending' | 'done' | 'error'
    msg?: string
    rank?: number
    todayRank?: number
  }>({ state: 'idle' })
  const [shared, setShared] = useState(false)

  useEffect(() => {
    const t = window.setTimeout(() => {
      setBest(Number(read(BEST_KEY, '0')) || 0)
      setBlade(readGameBlade())
      setCursorBladeState(readCursorBlade()?.id ?? null)
    }, 0)
    const sync = () => setCursorBladeState(readCursorBlade()?.id ?? null)
    window.addEventListener(BLADE_EVENT, sync)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener(BLADE_EVENT, sync)
    }
  }, [])

  // ---------------------------------------------------------------- full screen
  const enterFull = useCallback(() => {
    setFull(true)
    const el = wrapRef.current
    // Needs a user gesture; where it is refused (or missing, e.g. iPhone), the
    // fixed full-viewport stage below still fills the screen.
    if (el && !document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {})
    }
  }, [])
  const exitFull = useCallback(() => {
    setFull(false)
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  }, [])
  useEffect(() => {
    // Esc in real full screen: drop back to the in-page stage too.
    const onChange = () => {
      if (!document.fullscreenElement) setFull(false)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])
  useEffect(() => {
    // The page behind a full stage must not scroll.
    if (!full) return
    const lenis = window.__lenis
    lenis?.stop()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      lenis?.start()
      document.body.style.overflow = prev
    }
  }, [full])


  const game = useRef({
    things: [] as Thing[],
    splats: [] as Array<{ x: number; y: number; r: number; life: number; color: string }>,
    trail: [] as Array<{ x: number; y: number; t: number }>,
    popups: [] as Array<{ x: number; y: number; text: string; life: number; color: string; big?: boolean }>,
    score: 0,
    lives: LIVES,
    combo: 0,
    lastCut: 0,
    spawnIn: 0,
    slowUntil: 0,
    feverUntil: 0,
    started: 0,
    elapsed: 0,
    peakSpeed: 1,
    best: 0,
    passedBest: false,
    stats: { cuts: 0, golds: 0, maxMult: 1, time: 0, coffees: 0, fevers: 0, speed: 1 } as Record<StatKey, number>,
    missions: [] as Array<{ key: StatKey; goal: number; text: string; done: boolean }>,
    bladeRgb: [26, 24, 22] as readonly number[],
    w: 800,
    h: 480,
    down: false,
    phase: 'idle' as Phase,
  })

  /** Leave the stage: abandon any run, back to the start screen, out of full screen. */
  const quit = useCallback(() => {
    game.current.phase = 'idle'
    game.current.down = false
    setPhase('idle')
    exitFull()
  }, [exitFull])
  const chooseBlade = useCallback((id: BladeId) => {
    setBlade(id)
    setGameBlade(id)
    const b = BLADES.find((x) => x.id === id)
    // Takes effect mid-run too.
    if (b) game.current.bladeRgb = b.color
    // Already wearing a blade as the cursor? Keep the cursor in step.
    if (readCursorBlade()) setCursorBlade(id)
  }, [])
  const toggleCursor = useCallback(() => {
    setCursorBlade(cursorBlade === blade ? null : blade)
  }, [blade, cursorBlade])

  const end = useCallback((reason: string) => {
    const g = game.current
    if (g.phase !== 'playing') return
    g.phase = 'over'
    const prevBest = g.best
    const newBest = Math.max(prevBest, g.score)
    write(BEST_KEY, String(newBest))
    setBest(newBest)
    const unlocked = BLADES.filter((b) => b.at > 0 && prevBest < b.at && newBest >= b.at).map((b) => b.id)
    setResult({
      score: g.score,
      speed: Math.round(g.peakSpeed * 10) / 10,
      reason,
      prevBest,
      missionsDone: g.missions.filter((m) => m.done).length,
      unlocked,
    })
    setSubmit({ state: 'idle' })
    setShared(false)
    // Deal fresh missions for the next run.
    setMissions(pickMissions())
    setPhase('over')
  }, [])

  const start = useCallback((fullscreen = true) => {
    const g = game.current
    if (g.phase === 'playing') return
    if (fullscreen) enterFull()
    const chosen = missions
    Object.assign(g, {
      things: [],
      splats: [],
      trail: [],
      popups: [],
      score: 0,
      lives: LIVES,
      combo: 0,
      spawnIn: 0.6,
      slowUntil: 0,
      feverUntil: 0,
      started: performance.now(),
      elapsed: 0,
      peakSpeed: 1,
      best: Number(read(BEST_KEY, '0')) || 0,
      passedBest: false,
      stats: { cuts: 0, golds: 0, maxMult: 1, time: 0, coffees: 0, fevers: 0, speed: 1 },
      missions: chosen.map((m) => ({ ...m, done: false })),
      bladeRgb: BLADES.find((b) => b.id === blade)?.color ?? BLADES[0].color,
      phase: 'playing' as Phase,
    })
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
  }, [missions, blade, enterFull])

  // The floating "Play" chip and the challenge link start a run from anywhere.
  useEffect(() => {
    // The launcher may fire before this lazy chunk has loaded, so it also
    // leaves a flag; pick it up once we are mounted.
    const w = window as unknown as { __dojoPending?: boolean }
    const onStart = () => {
      w.__dojoPending = false
      start()
    }
    if (w.__dojoPending || autoStart) {
      // After the page's entrance settles (it animates transform, which would
      // pin the fixed stage to the section instead of the viewport).
      const t = window.setTimeout(onStart, 900)
      window.addEventListener('dojo-start', onStart)
      return () => {
        window.clearTimeout(t)
        window.removeEventListener('dojo-start', onStart)
      }
    }
    window.addEventListener('dojo-start', onStart)
    return () => window.removeEventListener('dojo-start', onStart)
  }, [start, autoStart])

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

  // ---------------------------------------------------------------- loop
  useEffect(() => {
    if (phase !== 'playing') return
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    const g = game.current
    let frame = 0
    let last = performance.now()

    const pop = (x: number, y: number, text: string, color = 'rgba(191,42,34,1)', big = false) =>
      g.popups.push({ x, y, text, life: big ? 1.8 : 1, color, big })

    const award = (pts: number) => {
      g.score += pts
      if (!g.passedBest && g.best > 0 && g.score > g.best) {
        g.passedBest = true
        pop(g.w / 2, g.h * 0.3, 'NEW PERSONAL BEST!', 'rgba(184,134,11,1)', true)
      }
      const badge = BADGES.find((bd) => g.score >= bd.at && g.score - pts < bd.at)
      if (badge) pop(g.w / 2, g.h * 0.38, `★ ${badge.name}`, badge.color, true)
    }

    const checkMissions = () => {
      for (const m of g.missions) {
        if (m.done || g.stats[m.key] < m.goal) continue
        m.done = true
        award(10)
        pop(g.w / 2, g.h * 0.22, `✓ ${m.text}  +10`, 'rgba(46,125,50,1)', true)
      }
    }

    const spawn = (speed: number) => {
      const d = tuning(speed)
      const roll = Math.random()
      let kind: Kind = 'bug'
      if (roll < d.prod) kind = 'prod'
      else if (roll < d.prod + 0.03 && g.lives < MAX_LIVES && g.elapsed > 10) kind = 'coffee'
      else if (roll < d.prod + 0.08) kind = 'gold'
      else if (roll < d.prod + 0.105 && g.elapsed > 15) kind = 'hotfix'

      const x = g.w * (0.15 + Math.random() * 0.7)
      const base = kind === 'prod' ? 30 : kind === 'bug' ? 24 + Math.random() * 6 : 22
      g.things.push({
        kind,
        x,
        y: g.h + 30,
        vx: (g.w / 2 - x) * (0.25 + Math.random() * 0.35) * d.arc,
        vy: -(g.h * (1.05 + Math.random() * 0.35)) * d.arc,
        r: base * (kind === 'bug' || kind === 'gold' ? d.size : 1),
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 3,
        label: kind === 'bug' ? BUG_NAMES[(Math.random() * BUG_NAMES.length) | 0] : '',
        cut: false,
        nx: 0,
        ny: 0,
        t: 0,
        g: g.h * 1.25 * d.arc * d.arc,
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
        ctx.shadowColor = 'rgba(212,160,23,0.85)'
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
      const color =
        t.kind === 'prod' ? '#F4EEE2' : t.kind === 'gold' ? '#C9971C' : t.kind === 'coffee' ? '#5C3A21' : t.kind === 'hotfix' ? '#274A78' : '#1A1816'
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

    const tick = (now: number) => {
      if (g.phase !== 'playing') return
      const realDt = Math.min(0.033, (now - last) / 1000)
      last = now
      const slow = now < g.slowUntil
      const fever = now < g.feverUntil
      const dt = realDt * (slow ? 0.45 : 1)
      g.elapsed += realDt
      const speed = speedAt(g.elapsed, g.score)
      g.peakSpeed = Math.max(g.peakSpeed, speed)
      g.stats.time = g.elapsed
      g.stats.speed = speed
      const d = tuning(speed)

      g.spawnIn -= dt
      if (g.spawnIn <= 0) {
        spawn(speed)
        if (Math.random() < d.multi) spawn(speed)
        if (speed > 2 && Math.random() < d.multi / 2) spawn(speed)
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
          const splat = t.kind === 'prod' ? 'rgba(191,42,34,' : t.kind === 'gold' ? 'rgba(201,151,28,' : 'rgba(26,24,22,'
          g.splats.push({ x: t.x, y: t.y, r: t.r * (1.6 + Math.random()), life: 1, color: splat })

          if (t.kind === 'prod') {
            end('You cut the PROD DB. Rollback!')
            return
          }
          if (t.kind === 'coffee') {
            g.lives = Math.min(MAX_LIVES, g.lives + 1)
            g.stats.coffees++
            pop(t.x, t.y - 28, '+1 life', 'rgba(92,58,33,1)')
            checkMissions()
            continue
          }
          if (t.kind === 'hotfix') {
            g.slowUntil = now + 4000
            pop(t.x, t.y - 28, 'hotfix: slow-mo', 'rgba(39,74,120,1)')
            continue
          }
          g.combo = now - g.lastCut < 450 ? g.combo + 1 : 1
          g.lastCut = now
          if (g.combo === FEVER_CHAIN && !fever) {
            g.feverUntil = now + FEVER_MS
            g.stats.fevers++
            pop(g.w / 2, g.h * 0.46, 'FEVER! ×2', 'rgba(201,151,28,1)', true)
          }
          const mult = (g.combo >= 6 ? 3 : g.combo >= 3 ? 2 : 1) * (now < g.feverUntil ? 2 : 1)
          g.stats.maxMult = Math.max(g.stats.maxMult, g.combo >= 6 ? 3 : g.combo >= 3 ? 2 : 1)
          g.stats.cuts++
          if (t.kind === 'gold') g.stats.golds++
          const gain = (t.kind === 'gold' ? 5 : 1) * mult
          award(gain)
          if (t.kind === 'gold') pop(t.x, t.y - 28, `golden +${gain}`, 'rgba(184,134,11,1)')
          else if (mult > 1) pop(t.x, t.y - 28, `+${gain}`)
          checkMissions()
        }
      }
      checkMissions()

      // ---------------------------------------------------------- draw
      ctx.clearRect(0, 0, g.w, g.h)
      if (fever) {
        ctx.fillStyle = `rgba(201,151,28,${0.07 + 0.03 * Math.sin(now / 90)})`
        ctx.fillRect(0, 0, g.w, g.h)
      } else if (slow) {
        ctx.fillStyle = 'rgba(39,74,120,0.06)'
        ctx.fillRect(0, 0, g.w, g.h)
      }
      // Speed lines at the edges make the acceleration felt.
      if (speed > 1.3) {
        ctx.strokeStyle = `rgba(26,24,22,${Math.min(0.12, (speed - 1.3) * 0.08)})`
        ctx.lineWidth = 1
        for (let i = 0; i < 10; i++) {
          const y = ((now / (6 / speed)) + i * 97) % g.h
          ctx.beginPath()
          ctx.moveTo(0, y)
          ctx.lineTo(40 * speed, y)
          ctx.moveTo(g.w, (y + 50) % g.h)
          ctx.lineTo(g.w - 40 * speed, (y + 50) % g.h)
          ctx.stroke()
        }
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

      const [br, bg, bb] = fever ? [201, 151, 28] : g.bladeRgb
      if (trail.length > 1) {
        for (let i = 1; i < trail.length; i++) {
          const p = trail[i - 1]
          const q = trail[i]
          ctx.strokeStyle = `rgba(${br},${bg},${bb},${i / trail.length})`
          ctx.lineWidth = 1 + (i / trail.length) * (fever ? 9 : 6)
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(q.x, q.y)
          ctx.stroke()
        }
      }

      for (const p of g.popups) {
        p.life -= realDt * (p.big ? 0.7 : 1.1)
        p.y -= realDt * (p.big ? 18 : 40)
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life))
        ctx.fillStyle = p.color
        ctx.font = p.big ? 'bold 22px ui-sans-serif, system-ui' : 'bold 15px ui-monospace, monospace'
        ctx.textAlign = 'center'
        ctx.fillText(p.text, p.x, p.y)
        ctx.globalAlpha = 1
      }
      g.popups = g.popups.filter((p) => p.life > 0)

      // HUD — score, speed meter, missions, lives
      ctx.fillStyle = '#1A1816'
      ctx.font = 'bold 24px ui-sans-serif, system-ui'
      ctx.textAlign = 'left'
      ctx.fillText(String(g.score), 18, 36)
      ctx.font = '600 10px ui-monospace, monospace'
      const tags = [`SPEED ×${speed.toFixed(1)}`]
      if (g.combo >= 3) tags.push(`COMBO ×${g.combo >= 6 ? 3 : 2}`)
      if (fever) tags.push('FEVER ×2')
      if (slow) tags.push('SLOW-MO')
      ctx.fillText(tags.join('  ·  '), 18, 52)
      // speed bar
      ctx.fillStyle = 'rgba(26,24,22,0.1)'
      ctx.fillRect(18, 58, 120, 4)
      ctx.fillStyle = speed > 2.4 ? '#BF2A22' : '#1A1816'
      ctx.fillRect(18, 58, 120 * Math.min(1, (speed - 1) / 2.2), 4)
      // missions
      ctx.font = '600 10px ui-monospace, monospace'
      g.missions.forEach((m, i) => {
        ctx.fillStyle = m.done ? 'rgba(46,125,50,0.95)' : 'rgba(26,24,22,0.55)'
        const prog = m.key === 'speed' ? g.stats.speed.toFixed(1) : Math.floor(g.stats[m.key])
        ctx.fillText(`${m.done ? '✓' : '○'} ${m.text}${m.done ? '' : ` (${prog}/${m.goal})`}`, 18, 78 + i * 14)
      })
      if (g.best > 0) {
        ctx.fillStyle = 'rgba(26,24,22,0.45)'
        ctx.fillText(g.passedBest ? 'NEW BEST' : `BEST ${g.best}`, 18, 78 + 3 * 14 + 4)
      }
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
        body: JSON.stringify({
          action: 'submit',
          ticket: ticket.current,
          score: result.score,
          level: Math.max(10, Math.round(result.speed * 10)),
          ...form,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setSubmit({ state: 'error', msg: data.error ?? 'Could not submit.' })
        return
      }
      ticket.current = null
      setSubmit({ state: 'done', rank: data.rank, todayRank: data.todayRank })
      onLeaderboard?.(data.top, data.today)
    } catch {
      setSubmit({ state: 'error', msg: 'Network error — try again.' })
    }
  }

  const share = async () => {
    const url = `${window.location.origin}/dojo/bug-slayer?beat=${result.score}`
    const text = `I scored ${result.score} in Bug Slayer on Faiz's portfolio. Beat it:`
    try {
      if (navigator.share) await navigator.share({ title: 'Bug Slayer', text, url })
      else await navigator.clipboard.writeText(`${text} ${url}`)
      setShared(true)
    } catch {
      /* cancelled */
    }
  }

  // Near-miss: how far from the next place on today's board.
  const nearMiss = (() => {
    if (phase !== 'over' || result.score <= 0) return null
    const above = today.filter((s) => s.score > result.score)
    if (above.length === 0) return today.length ? 'That beats everyone today — submit it!' : 'No one has scored today — take #1!'
    const target = above[above.length - 1]
    return `${target.score - result.score + 1} more points for #${target.rank} today`
  })()

  const unlockedBlades = BLADES.filter((b) => best >= b.at)
  const nextBlade = BLADES.find((b) => best < b.at)
  const badge = badgeFor(result.score)
  const facts = (bladeId: string) => {
    if (highlights.length === 0) return null
    const i = BLADES.findIndex((b) => b.id === bladeId)
    return highlights[i % highlights.length]
  }
  const featured = highlights.length ? highlights[result.score % highlights.length] : null
  const field = 'w-full rounded-lg border border-sumi/15 bg-paper px-3 py-2 text-sm text-sumi placeholder:text-muted focus:border-vermillion'

  return (
    <div
      ref={wrapRef}
      className={`dojo-stage select-none overflow-hidden bg-paper-raised ${
        full ? 'fixed inset-0 z-[70] h-[100dvh] w-screen' : `relative rounded-2xl border border-sumi/10 ${heightClass}`
      }`}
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
        <div data-lenis-prevent className="absolute inset-0 overflow-y-auto bg-paper-raised/92 p-5 pb-16 backdrop-blur-[1px]">
          <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center text-center">
            {phase === 'idle' ? (
              <>
                <Bug className="mb-2 h-8 w-8 text-vermillion" />
                <h3 className="text-2xl font-bold text-sumi">Bug Slayer</h3>
                {challenge ? (
                  <p className="mt-2 rounded-lg bg-vermillion/10 px-3 py-1.5 text-sm font-semibold text-vermillion">
                    You were challenged — beat {challenge}!
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Swipe to cut bugs before they hit production. It never stops speeding up.{' '}
                    <span className="font-semibold text-vermillion">Never cut the PROD DB.</span>
                  </p>
                )}

                {/* The main action sits right under the title so it is never
                    below the fold — on phones the details below scroll. */}
                <button
                  type="button"
                  onClick={() => start()}
                  className="press-ink mt-4 inline-flex items-center gap-2 rounded-lg bg-sumi px-7 py-3 text-sm font-semibold text-paper shadow-md transition-colors hover:bg-vermillion"
                >
                  <Play className="h-4 w-4" /> Draw your blade
                </button>

                <div className="mt-4 w-full rounded-xl border border-sumi/10 bg-paper p-3 text-left">
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-sumi">
                    <Target className="h-3.5 w-3.5 text-vermillion" /> This run&apos;s missions · +10 each
                  </p>
                  <ul className="space-y-1 text-sm text-sumi/85">
                    {missions.map((m) => (
                      <li key={m.key}>○ {m.text}</li>
                    ))}
                  </ul>
                  <button type="button" onClick={() => setMissions(pickMissions())} className="mt-1.5 text-xs text-muted underline hover:text-vermillion">
                    shuffle missions
                  </button>
                </div>

                <p className="mt-3 text-[11px] text-muted">
                  Your best: <strong className="text-sumi">{best}</strong>
                  {nextBlade ? ` · next blade (and a fact about my work) at ${nextBlade.at}` : ' · every blade unlocked'}
                  {' · '}pick your blade below
                </p>

                <ul className="mt-3 flex flex-wrap justify-center gap-1.5 text-[11px] text-sumi/75">
                  <li className="rounded-full border border-sumi/10 bg-paper px-2 py-0.5">☕ +1 life</li>
                  <li className="rounded-full border border-sumi/10 bg-paper px-2 py-0.5">golden bug +5</li>
                  <li className="rounded-full border border-sumi/10 bg-paper px-2 py-0.5">⚡ slow-mo</li>
                  <li className="rounded-full border border-sumi/10 bg-paper px-2 py-0.5">8-chain = FEVER ×2</li>
                </ul>
              </>
            ) : (
              <>
                <Trophy className="mb-1 h-7 w-7 text-vermillion" />
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-vermillion">{result.reason}</p>
                <p className="mt-1 text-5xl font-black text-sumi">{result.score}</p>
                <p className="text-sm text-muted-foreground">
                  top speed ×{result.speed.toFixed(1)} · missions {result.missionsDone}/3 · best {best}
                  {result.score > result.prevBest && result.prevBest > 0 ? ' — new record!' : ''}
                </p>
                {badge && (
                  <p className="mt-1 text-sm font-bold" style={{ color: badge.color }}>
                    ★ {badge.name}
                  </p>
                )}
                {nearMiss && <p className="mt-1 text-sm font-semibold text-vermillion">{nearMiss}</p>}

                {/* Unlocks reveal a fact about the work — the portfolio inside the game */}
                {result.unlocked.map((id) => {
                  const b = BLADES.find((x) => x.id === id)!
                  const f = facts(id)
                  return (
                    <div key={id} className="mt-3 w-full rounded-xl border-2 p-3 text-left" style={{ borderColor: `rgb(${b.color.join(',')})` }}>
                      <p className="text-xs font-bold uppercase tracking-wide" style={{ color: `rgb(${b.color.join(',')})` }}>
                        {b.name} blade unlocked
                      </p>
                      {f && (
                        <p className="mt-1 text-sm text-sumi">
                          Unlocked fact: <strong>{f.title}</strong> — {f.fact}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => chooseBlade(b.id)}
                          disabled={blade === b.id}
                          className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold text-paper disabled:opacity-60"
                          style={{ background: `rgb(${b.color.join(',')})` }}
                        >
                          {blade === b.id ? <><Check className="h-3.5 w-3.5" /> Equipped</> : 'Equip blade'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            chooseBlade(b.id)
                            setCursorBlade(b.id)
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-sumi/15 px-3 py-1 text-xs font-semibold text-sumi hover:border-vermillion hover:text-vermillion"
                        >
                          <MousePointer2 className="h-3.5 w-3.5" />
                          {cursorBlade === b.id ? 'Your cursor' : 'Use as site cursor'}
                        </button>
                      </div>
                    </div>
                  )
                })}

                {result.score > 0 &&
                  (submit.state === 'done' ? (
                    <div className="mt-3 w-full rounded-lg bg-green-700/10 px-3 py-2 text-sm text-green-800">
                      You&apos;re <strong>#{submit.todayRank}</strong> today and #{submit.rank} all-time.
                      <button
                        type="button"
                        onClick={share}
                        className="ml-2 inline-flex items-center gap-1 font-semibold text-sumi underline hover:text-vermillion"
                      >
                        <Share2 className="h-3.5 w-3.5" /> {shared ? 'Link copied!' : 'Challenge a friend'}
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={sendScore} className="mt-3 w-full space-y-2 text-left">
                      <div className="flex gap-2">
                        <input
                          required
                          maxLength={20}
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                          placeholder="Your name *"
                          aria-label="Name for the leaderboard"
                          className={field}
                        />
                        <button
                          type="submit"
                          disabled={submit.state === 'sending'}
                          className="press-ink inline-flex flex-none items-center gap-1.5 rounded-lg bg-vermillion px-3 py-2 text-sm font-semibold text-paper hover:bg-sumi disabled:opacity-50"
                        >
                          <Send className="h-4 w-4" /> {submit.state === 'sending' ? '…' : 'Submit'}
                        </button>
                      </div>
                      <input
                        maxLength={60}
                        value={form.role}
                        onChange={(e) => setForm({ ...form, role: e.target.value })}
                        placeholder="Your role (optional, only Faiz sees it)"
                        aria-label="Your role (optional)"
                        className={field}
                      />
                      {submit.state === 'error' && <p className="text-xs font-semibold text-vermillion">{submit.msg}</p>}
                    </form>
                  ))}

                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => start()}
                    className="press-ink inline-flex items-center gap-2 rounded-lg bg-sumi px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-vermillion"
                  >
                    <RotateCcw className="h-4 w-4" /> Play again
                  </button>
                  <button
                    type="button"
                    onClick={quit}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sumi/15 px-4 py-2.5 text-sm font-semibold text-sumi hover:border-vermillion hover:text-vermillion"
                  >
                    <LogOut className="h-4 w-4" /> Exit
                  </button>
                  {submit.state !== 'done' && result.score > 0 && (
                    <button
                      type="button"
                      onClick={share}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sumi/15 px-3 py-2.5 text-sm font-semibold text-sumi hover:border-vermillion hover:text-vermillion"
                    >
                      <Share2 className="h-4 w-4" /> {shared ? 'Copied!' : 'Challenge'}
                    </button>
                  )}
                </div>

                {/* The point of the portfolio: an easy way to reach Faiz */}
                <div className="mt-4 w-full rounded-xl border border-sumi/10 bg-paper p-3 text-left">
                  <p className="text-xs text-muted">Fixing bugs is the day job. While you were playing:</p>
                  {featured && (
                    <button
                      type="button"
                      onClick={() => {
                        scrollToId('projects')
                        window.setTimeout(() => window.dispatchEvent(new CustomEvent('open-project', { detail: featured.id })), 1100)
                      }}
                      className="mt-1 flex w-full items-start gap-1 text-left text-sm text-sumi hover:text-vermillion"
                    >
                      <span>
                        <strong>{featured.title}</strong> — {featured.fact}
                      </span>
                      <ArrowUpRight className="mt-0.5 h-4 w-4 flex-none" />
                    </button>
                  )}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <a
                      href={SITE_CONFIG.links.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0A66C2] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                    >
                      <Linkedin className="h-3.5 w-3.5" /> Connect
                    </a>
                    <button
                      type="button"
                      onClick={openResumes}
                      className="inline-flex items-center gap-1.5 rounded-full border border-sumi/15 px-3 py-1.5 text-xs font-semibold text-sumi hover:border-vermillion hover:text-vermillion"
                    >
                      <FileText className="h-3.5 w-3.5" /> Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToId('contact')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-sumi/15 px-3 py-1.5 text-xs font-semibold text-sumi hover:border-vermillion hover:text-vermillion"
                    >
                      <Mail className="h-3.5 w-3.5" /> Say hi
                    </button>
                  </div>
                </div>
                {unlockedBlades.length > 1 && (
                  <p className="mt-2 flex items-center gap-1 text-[11px] text-muted">
                    <Flame className="h-3 w-3" /> {unlockedBlades.length}/{BLADES.length} blades unlocked
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Blade bar — always on the stage, so switching (even mid-run) and
          wearing a blade as the cursor are one tap away. */}
      <div
        className={`absolute inset-x-0 bottom-0 z-20 flex justify-center px-2 pb-2.5 ${phase === 'playing' ? 'pointer-events-none' : ''}`}
      >
        <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-sumi/10 bg-paper/90 p-1 shadow-sm backdrop-blur">
          {BLADES.map((b) => {
            const open = best >= b.at
            const on = blade === b.id
            return (
              <button
                key={b.id}
                type="button"
                disabled={!open}
                onClick={() => chooseBlade(b.id)}
                aria-pressed={on}
                aria-label={open ? `${b.name} blade` : `${b.name} blade, unlocks at a best of ${b.at}`}
                title={open ? `${b.name} blade` : `${b.name} — unlocks at a best of ${b.at}`}
                className={`relative flex h-8 items-center gap-1.5 rounded-full px-2 text-[11px] font-semibold transition-colors ${
                  on ? 'bg-sumi text-paper' : 'text-sumi hover:bg-sumi/5'
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <span
                  className="h-3.5 w-3.5 flex-none rounded-full ring-2 ring-paper"
                  style={{ background: `rgb(${b.color.join(',')})` }}
                />
                <span className={on ? 'inline' : 'hidden sm:inline'}>{b.name}</span>
                {!open && (
                  <span className="inline-flex items-center gap-0.5 font-mono text-[10px]">
                    <Lock className="h-3 w-3" />
                    {b.at}
                  </span>
                )}
              </button>
            )
          })}
          <span className="mx-0.5 h-5 w-px bg-sumi/15" />
          <button
            type="button"
            onClick={toggleCursor}
            aria-pressed={cursorBlade === blade}
            title={cursorBlade === blade ? 'Stop using this blade as your cursor' : 'Use this blade as your cursor across the site'}
            className={`flex h-8 items-center gap-1 rounded-full px-2 text-[11px] font-semibold transition-colors ${
              cursorBlade === blade ? 'bg-vermillion text-paper' : 'text-sumi hover:bg-sumi/5'
            }`}
          >
            <MousePointer2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{cursorBlade === blade ? 'Cursor on' : 'Cursor'}</span>
          </button>
          <button
            type="button"
            onClick={full ? exitFull : enterFull}
            aria-label={full ? 'Exit full screen' : 'Full screen'}
            title={full ? 'Exit full screen (Esc)' : 'Full screen'}
            className="flex h-8 w-8 items-center justify-center rounded-full text-sumi hover:bg-sumi/5"
          >
            {full ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          {(full || phase !== 'idle') && (
            <button
              type="button"
              onClick={quit}
              title={phase === 'playing' ? 'Quit this run' : 'Exit'}
              className="flex h-8 items-center gap-1 rounded-full bg-sumi px-2.5 text-[11px] font-bold text-paper hover:bg-vermillion"
            >
              <LogOut className="h-3.5 w-3.5" /> Exit
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
