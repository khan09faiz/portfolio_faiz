/**
 * SakuraScene — the Dojo's backdrop: a lone samurai under a sakura tree,
 * a low red sun, and petals drifting down across the whole screen.
 *
 * Original art, drawn as SVG (one-line path data — see CLAUDE.md) plus one
 * small canvas for the falling petals. Fixed behind the page, never
 * interactive. Reduced motion: the scene stays, the petals do not fall.
 *
 * Blossom positions come from a seeded generator so the server and client
 * render identical markup (no hydration mismatch).
 */

'use client'

import { useEffect, useRef } from 'react'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

const CLUSTERS: Array<[number, number, number]> = [
  [612, 402, 1], [690, 416, 1.1], [770, 434, 1.2], [850, 452, 1.1], [930, 462, 1.25],
  [1000, 412, 1.2], [1068, 392, 1.1], [905, 372, 1.3], [820, 384, 1.1], [985, 340, 1.2],
  [1110, 350, 1], [745, 392, 0.9], [1050, 300, 1],
]

const BLOSSOMS = (() => {
  const rnd = seeded(7)
  const out: Array<{ x: number; y: number; r: number; o: number }> = []
  for (const [cx, cy, k] of CLUSTERS) {
    // Many small blossoms per cluster read as flowers; a few big ones as blobs.
    for (let i = 0; i < 38; i++) {
      const a = rnd() * Math.PI * 2
      const d = Math.sqrt(rnd()) * 62 * k
      out.push({
        x: Math.round(cx + Math.cos(a) * d * 1.35),
        y: Math.round(cy + Math.sin(a) * d * 0.75),
        r: Math.round((4 + rnd() * 9) * 10) / 10,
        o: Math.round((0.45 + rnd() * 0.5) * 100) / 100,
      })
    }
  }
  return out
})()

function Petals() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let w = 0
    let h = 0
    const fit = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    fit()
    const count = w < 640 ? 22 : 42
    const petals = Array.from({ length: count }, () => ({
      x: Math.random() * w * 1.2,
      y: Math.random() * h - h,
      s: 5 + Math.random() * 7,
      vy: 22 + Math.random() * 38,
      vx: -(12 + Math.random() * 30),
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 2.2,
      sway: Math.random() * Math.PI * 2,
      tone: Math.random(),
    }))
    let last = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      ctx.clearRect(0, 0, w, h)
      for (const p of petals) {
        p.sway += dt * 1.6
        p.x += (p.vx + Math.sin(p.sway) * 18) * dt
        p.y += p.vy * dt
        p.rot += p.vr * dt
        if (p.y > h + 20 || p.x < -30) {
          p.y = -20 - Math.random() * 80
          p.x = Math.random() * w * 1.2
        }
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(p.sway)))
        ctx.fillStyle = p.tone > 0.5 ? 'rgba(232,140,170,0.75)' : 'rgba(245,190,205,0.8)'
        ctx.beginPath()
        ctx.moveTo(0, -p.s)
        ctx.quadraticCurveTo(p.s * 0.9, -p.s * 0.2, 0, p.s)
        ctx.quadraticCurveTo(-p.s * 0.9, -p.s * 0.2, 0, -p.s)
        ctx.fill()
        ctx.restore()
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    // Pause when the tab is hidden.
    const onVis = () => {
      cancelAnimationFrame(frame)
      if (!document.hidden) {
        last = performance.now()
        frame = requestAnimationFrame(tick)
      }
    }
    window.addEventListener('resize', fit)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', fit)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" />
}

export function SakuraScene() {
  const reduced = useReducedMotion()
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <svg
        viewBox="0 0 1200 800"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 h-full w-full opacity-80"
      >
        <defs>
          <radialGradient id="sakura-sun" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgb(var(--vermillion))" stopOpacity="0.22" />
            <stop offset="100%" stopColor="rgb(var(--vermillion))" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* low red sun */}
        <circle cx="300" cy="300" r="260" fill="url(#sakura-sun)" />
        <circle cx="300" cy="300" r="120" fill="rgb(var(--vermillion))" opacity="0.13" />

        {/* far hills */}
        <path d="M0 640 C 140 590 260 610 380 580 C 520 545 640 600 780 570 C 920 540 1060 590 1200 560 L1200 800 L0 800 Z" fill="rgb(var(--sumi))" opacity="0.05" />

        {/* tree */}
        <g fill="rgb(var(--sumi))" opacity="0.82">
          <path d="M 985 800 C 968 720 990 640 945 560 C 915 510 880 485 810 462 L 816 450 C 884 468 922 492 955 535 C 965 470 1005 428 1066 404 L 1072 416 C 1016 440 982 480 976 545 C 1012 625 1018 710 1030 800 Z" />
          <path d="M 905 500 C 830 470 730 432 615 418 L 617 406 C 732 418 834 456 912 488 Z" />
          <path d="M 960 470 C 940 420 925 395 900 372 L 908 364 C 935 388 952 414 970 462 Z" />
          <path d="M 1040 418 C 1060 380 1070 350 1052 302 L 1062 298 C 1082 348 1072 384 1050 424 Z" />
        </g>
        {/* a soft canopy first, then individual blossoms over it */}
        <g fill="rgb(var(--sakura))" opacity="0.22">
          {CLUSTERS.map(([x, y, k], i) => (
            <ellipse key={i} cx={x} cy={y} rx={78 * k} ry={46 * k} />
          ))}
        </g>
        <g fill="rgb(var(--sakura))">
          {BLOSSOMS.map((b, i) => (
            <circle key={i} cx={b.x} cy={b.y} r={b.r} opacity={b.o} />
          ))}
        </g>
        <g fill="rgb(var(--paper))" opacity="0.55">
          {BLOSSOMS.filter((_, i) => i % 3 === 0).map((b, i) => (
            <circle key={i} cx={b.x - b.r * 0.25} cy={b.y - b.r * 0.25} r={b.r * 0.35} />
          ))}
        </g>

        {/* fallen petals on the ground */}
        <ellipse cx="760" cy="772" rx="420" ry="26" fill="rgb(var(--sakura))" opacity="0.25" />

        {/* samurai, from behind, facing the sun */}
        <g fill="rgb(var(--sumi))">
          <ellipse cx="560" cy="770" rx="120" ry="12" opacity="0.18" />
          <circle cx="560" cy="530" r="19" />
          <ellipse cx="561" cy="507" rx="7" ry="9" />
          <path d="M 522 552 C 540 546 580 546 598 552 L 612 630 L 604 648 L 516 648 L 508 630 Z" />
          <path d="M 514 640 L 606 640 L 636 768 L 484 768 Z" />
          <path d="M 586 612 L 690 578 L 692 584 L 590 620 Z" />
          <path d="M 560 628 L 590 616 L 592 624 L 562 636 Z" fill="rgb(var(--vermillion))" />
          <path d="M 600 548 L 640 520 L 644 526 L 606 556 Z" opacity="0.9" />
        </g>

      </svg>
      {!reduced && <Petals />}
    </div>
  )
}
