/**
 * ChapterScene — a full-screen "title card" between chapters, so each chapter
 * feels like its own world you pass into, the way a film cuts to a new act.
 *
 * Scroll-driven (it plays as fast or slow as the visitor scrolls, forwards and
 * backwards) and pinned for a short stretch:
 *   1. the chapter's kanji gathers out of a blur while an ensō circle paints
 *      itself and the chapter's name slides along a huge outlined title
 *   2. a disc of the chapter's colour floods out from the centre
 *   3. the camera "passes through" the kanji (it scales past the screen) and
 *      the chapter's content arrives below
 *
 * Purely decorative (aria-hidden); the section's own heading carries the
 * meaning. Reduced motion: a short static card, no pinning.
 * Keep SVG path data on ONE line (CLAUDE.md).
 */

'use client'

import { useRef } from 'react'
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'

const ENSO = 'M 100 18 C 150 16 186 56 184 104 C 182 150 144 184 98 182 C 52 180 16 144 18 98 C 20 58 50 26 88 19'

interface ChapterSceneProps {
  number: string
  kanji: string
  title: string
  line: string
  /** CSS custom property holding an "r g b" triple, e.g. '--vermillion'. */
  tone: string
}

function useRange(p: MotionValue<number>, input: number[], output: number[]) {
  return useTransform(p, input, output, { clamp: true })
}

export function ChapterScene(props: ChapterSceneProps) {
  const reduced = useReducedMotion()
  if (reduced) {
    const { number, kanji, title, tone } = props
    return (
      <div aria-hidden="true" className="container flex h-[45vh] flex-col items-center justify-center text-center">
        <span className="font-serif text-[22vmin] font-black leading-none" style={{ color: `rgb(var(${tone}) / 0.85)` }}>
          {kanji}
        </span>
        <span className="mt-2 font-mono text-xs uppercase tracking-[0.4em] text-muted">
          {number} · {title}
        </span>
      </div>
    )
  }
  // A separate component, so useScroll is created only once the element it
  // tracks is in the DOM. (useReducedMotion can flip after hydration; a
  // useScroll set up while the ref was empty silently tracks the whole page.)
  return <SceneInMotion {...props} />
}

function SceneInMotion({ number, kanji, title, line, tone }: ChapterSceneProps) {
  const ref = useRef<HTMLDivElement>(null)
  // 0 = scene top meets the viewport bottom; 1 = scene bottom leaves the top.
  // With a 170vh scene that is 270vh of travel; it is pinned for 0.37 → 0.63.
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start end', 'end start'] })

  const kanjiScale = useRange(p, [0.12, 0.36, 0.47, 0.62], [0.55, 1, 1.08, 9])
  const kanjiOpacity = useRange(p, [0.12, 0.3, 0.52, 0.6], [0, 1, 1, 0])
  const kanjiBlur = useTransform(useRange(p, [0.12, 0.32], [14, 0]), (v) => `blur(${v}px)`)
  const enso = useRange(p, [0.18, 0.42], [0, 1])
  const ensoOpacity = useRange(p, [0.18, 0.25, 0.5, 0.56], [0, 1, 1, 0])
  const textOpacity = useRange(p, [0.28, 0.38, 0.5, 0.56], [0, 1, 1, 0])
  const textY = useRange(p, [0.28, 0.38], [24, 0])
  const marqueeX = useTransform(useRange(p, [0, 1], [18, -38]), (v) => `${v}%`)
  const flood = useRange(p, [0.46, 0.6], [0, 3.2])
  const floodOpacity = useRange(p, [0.46, 0.5, 0.6, 0.68], [0, 0.95, 0.95, 0])

  return (
    <div ref={ref} aria-hidden="true" className="relative h-[170vh]">
      <div className="sticky top-0 flex h-screen items-center justify-center overflow-hidden">
        {/* a huge outlined title drifting across, like an opening credit */}
        <motion.span
          style={{ x: marqueeX, WebkitTextStroke: `1.5px rgb(var(${tone}) / 0.22)` }}
          className="pointer-events-none absolute top-[14%] select-none whitespace-nowrap text-[18vw] font-black uppercase leading-none text-transparent"
        >
          {title} · {title}
        </motion.span>

        {/* the colour of the chapter, flooding out of the centre */}
        <motion.div
          style={{ scale: flood, opacity: floodOpacity, background: `radial-gradient(circle, rgb(var(${tone}) / 0.95) 0%, rgb(var(${tone}) / 0.85) 55%, rgb(var(${tone}) / 0) 72%)` }}
          className="pointer-events-none absolute h-[100vmax] w-[100vmax] rounded-full"
        />

        <motion.svg viewBox="0 0 200 200" className="absolute h-[62vmin] w-[62vmin]" style={{ opacity: ensoOpacity }}>
          <motion.path
            d={ENSO}
            fill="none"
            strokeWidth="9"
            strokeLinecap="round"
            style={{ pathLength: enso, stroke: `rgb(var(${tone}))` }}
          />
        </motion.svg>

        <motion.span
          style={{ scale: kanjiScale, opacity: kanjiOpacity, filter: kanjiBlur }}
          className="relative select-none font-serif text-[30vmin] font-black leading-none text-sumi will-change-transform"
        >
          {kanji}
        </motion.span>

        <motion.div style={{ opacity: textOpacity, y: textY }} className="absolute bottom-[14%] flex flex-col items-center text-center">
          <span className="hanko-seal h-8 min-w-8 px-1.5 font-mono text-[11px] font-black">{number}</span>
          <span className="mt-3 text-3xl font-black text-sumi sm:text-5xl">{title}</span>
          <span className="mt-2 max-w-md px-6 text-sm text-sumi/70">{line}</span>
        </motion.div>
      </div>
    </div>
  )
}
