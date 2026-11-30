/**
 * InkDivider — a brush stroke that paints itself across the page as you
 * scroll past it, with a seal stamped at the end. Marks the passage between
 * chapters.
 *
 * The stroke is tied to scroll position (not a one-shot animation), so
 * scrolling back up un-paints it — the page feels like it responds to you.
 * Reduced motion: drawn in full, no tracking.
 *
 * Keep `d` on ONE line (AGENTS.md §5 — multi-line path data breaks hydration).
 */

'use client'

import { useRef } from 'react'
import { motion, useScroll, useSpring, useTransform } from 'framer-motion'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'

const STROKE = 'M4 34 C 120 10, 220 50, 340 28 S 560 8, 700 30 S 900 52, 1020 24 S 1150 14, 1196 30'

export function InkDivider({ label, flip = false }: { label?: string; flip?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 95%', 'start 35%'] })
  const eased = useSpring(scrollYProgress, { stiffness: 90, damping: 24 })
  const length = useTransform(eased, [0, 1], [0, 1])
  const seal = useTransform(eased, [0.85, 1], [0, 1])
  const sealScale = useTransform(eased, [0.85, 1], [1.8, 1])

  return (
    <div ref={ref} aria-hidden="true" className="container relative py-6">
      <svg viewBox="0 0 1200 60" className={`h-10 w-full overflow-visible sm:h-14 ${flip ? '-scale-x-100' : ''}`} preserveAspectRatio="none">
        <path d={STROKE} fill="none" className="stroke-sumi/[0.06]" strokeWidth="10" strokeLinecap="round" />
        <motion.path
          d={STROKE}
          fill="none"
          className="stroke-sumi"
          strokeWidth="7"
          strokeLinecap="round"
          style={{ pathLength: reduced ? 1 : length }}
        />
      </svg>
      {label && (
        <motion.span
          // y/rotate go through Framer: its inline transform would otherwise
          // override any translate/rotate class on this element.
          style={reduced ? { y: '-50%', rotate: -4 } : { y: '-50%', rotate: -4, opacity: seal, scale: sealScale }}
          className="hanko-seal absolute right-6 top-1/2 h-8 min-w-8 px-1.5 font-mono text-[10px] font-black"
        >
          {label}
        </motion.span>
      )}
    </div>
  )
}
