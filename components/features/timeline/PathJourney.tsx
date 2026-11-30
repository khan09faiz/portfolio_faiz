/**
 * PathJourney — chapter 04 as a pinned, sideways journey.
 *
 * Desktop: the section pins to the viewport and vertical scrolling slides the
 * milestones sideways, oldest to newest, while an ink line draws itself across
 * the top and each milestone's dot fills with vermillion as it is reached.
 *
 * Mobile / reduced motion: a plain vertical timeline with the same cards — a
 * pinned horizontal scroll on a phone fights the user's thumb.
 *
 * STICKY NEEDS VISIBLE OVERFLOW. Every ancestor up to the viewport must not be
 * overflow:hidden/auto (that creates a scroll container and sticky stops
 * sticking). app/page.tsx uses overflow-x-clip for exactly this reason.
 */

'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { motion, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { Briefcase, GraduationCap, MapPin, ScrollText } from 'lucide-react'
import type { TimelineItem } from '@/lib/types'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'
import { useMediaQuery } from '@/lib/hooks/useMediaQuery'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const fmt = (ym?: string) => {
  if (!ym) return 'Present'
  const [y, m] = ym.split('-')
  return `${MONTHS[Number(m) - 1] ?? ''} ${y}`.trim()
}

function kindOf(item: TimelineItem) {
  if (item.icon === 'patent') return { label: 'Patent', Icon: ScrollText }
  if (item.type === 'education') return { label: 'Education', Icon: GraduationCap }
  return { label: 'Experience', Icon: Briefcase }
}

function MilestoneCard({ item, index }: { item: TimelineItem; index: number }) {
  const { label, Icon } = kindOf(item)
  const patent = item.icon === 'patent'
  return (
    <article
      className={`relative flex h-full flex-col rounded-2xl border p-6 shadow-[0_24px_48px_-28px_rgb(var(--sumi)/0.35)] ${
        patent ? 'border-vermillion/40 bg-paper-raised' : 'border-sumi/10 bg-paper-raised'
      }`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-5 top-3 font-mono text-6xl font-black text-sumi/[0.06]"
      >
        {String(index + 1).padStart(2, '0')}
      </span>

      <div className="mb-3 flex items-center gap-2">
        <span
          className={`grid h-9 w-9 place-items-center rounded-lg ${
            patent ? '-rotate-3 bg-vermillion text-paper' : 'bg-sumi text-paper'
          }`}
        >
          <Icon className="h-4 w-4" />
        </span>
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-vermillion">
          {label}
        </span>
      </div>

      <h3 className="text-xl font-bold leading-snug text-sumi">{item.title}</h3>
      <p className="mt-1 text-sm font-semibold text-sumi/80">{item.organization}</p>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-muted">
        <span>
          {fmt(item.startDate)}
          {item.type !== 'achievement' && ` — ${fmt(item.endDate)}`}
        </span>
        {item.location && item.location !== 'India' && (
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3 w-3" />
            {item.location}
          </span>
        )}
      </p>

      {item.description && (
        <ul className="mt-4 space-y-2">
          {item.description.map((d, i) => (
            <li key={i} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
              <span className="mt-[0.55em] h-1 w-1 flex-none rounded-full bg-vermillion" />
              <span>{d}</span>
            </li>
          ))}
        </ul>
      )}

      {item.technologies && item.technologies.length > 0 && (
        <div className="mt-auto flex flex-wrap gap-1.5 pt-5">
          {item.technologies.map((t) => (
            <span key={t} className="rounded-md border border-sumi/10 bg-paper-sunk px-2 py-0.5 font-mono text-[11px] text-sumi/80">
              {t}
            </span>
          ))}
        </div>
      )}
    </article>
  )
}

/** A milestone dot on the ink line; fills when the journey reaches it. */
function Dot({ at, progress, year }: { at: number; progress: MotionValue<number>; year: string }) {
  const fill = useTransform(progress, [Math.max(0, at - 0.04), at], [0, 1])
  const scale = useTransform(progress, [Math.max(0, at - 0.04), at, Math.min(1, at + 0.06)], [0.7, 1.35, 1])
  return (
    <div className="absolute top-0 -translate-x-1/2" style={{ left: `${at * 100}%` }}>
      <motion.span
        style={{ scale }}
        className="relative block h-4 w-4 rounded-full border-2 border-sumi bg-paper"
      >
        <motion.span style={{ opacity: fill }} className="absolute inset-0.5 rounded-full bg-vermillion" />
      </motion.span>
      <span className="absolute left-1/2 top-6 -translate-x-1/2 font-mono text-xs font-bold text-sumi">{year}</span>
    </div>
  )
}

function Pinned({ items }: { items: TimelineItem[] }) {
  const outer = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const [distance, setDistance] = useState(0)

  useLayoutEffect(() => {
    const measure = () => {
      if (!track.current) return
      setDistance(Math.max(0, track.current.scrollWidth - window.innerWidth))
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (track.current) ro.observe(track.current)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  const { scrollYProgress } = useScroll({ target: outer, offset: ['start start', 'end end'] })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 })
  const x = useTransform(progress, (p) => -p * distance)
  const ink = useTransform(progress, [0, 1], [0, 1])

  const n = items.length
  const stops = items.map((_, i) => (n === 1 ? 0.5 : 0.06 + (i / (n - 1)) * 0.88))

  return (
    // Height = how long the visitor scrolls to travel the whole track.
    <div ref={outer} style={{ height: `calc(100vh + ${distance}px)` }} className="relative">
      <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
        {/* The ink line and milestone years */}
        <div className="container relative mb-10 h-10">
          {/* A scaled bar, not an SVG pathLength: pathLength draws via dashes,
              which break into segments on a non-uniformly scaled stroke. */}
          <div aria-hidden="true" className="absolute inset-x-4 top-[6px] h-[3px] rounded-full bg-sumi/10">
            <motion.div
              style={{ scaleX: ink }}
              className="h-full origin-left rounded-full bg-vermillion"
            />
          </div>
          <div className="absolute inset-x-4">
            {items.map((it, i) => (
              <Dot key={it.id} at={stops[i]} progress={progress} year={it.startDate.slice(0, 4)} />
            ))}
          </div>
        </div>

        <motion.div ref={track} style={{ x }} className="flex w-max items-stretch gap-8 pl-[max(1rem,calc((100vw-80rem)/2+2rem))] pr-[12vw]">
          {items.map((it, i) => (
            <div key={it.id} className="w-[min(34rem,80vw)] flex-none">
              <MilestoneCard item={it} index={i} />
            </div>
          ))}
          <div className="flex w-[22rem] flex-none flex-col justify-center">
            <p className="font-mono text-xs uppercase tracking-[0.3em] text-vermillion">Next</p>
            <p className="mt-2 text-3xl font-bold leading-tight text-sumi">Your team?</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Open to AI / ML engineering roles — on-site, hybrid or remote.
            </p>
          </div>
        </motion.div>

        <p className="container mt-8 font-mono text-[11px] text-muted">keep scrolling — the path moves sideways →</p>
      </div>
    </div>
  )
}

function Stacked({ items }: { items: TimelineItem[] }) {
  return (
    <ol className="container relative space-y-6 border-l-2 border-sumi/10 pl-6 sm:ml-4">
      {items.map((it, i) => (
        <li key={it.id} className="relative">
          <span className="absolute -left-[33px] top-6 h-4 w-4 rounded-full border-2 border-sumi bg-vermillion" />
          <MilestoneCard item={it} index={i} />
        </li>
      ))}
    </ol>
  )
}

export function PathJourney({ items }: { items: TimelineItem[] }) {
  const reduced = useReducedMotion()
  const wide = useMediaQuery('(min-width: 1024px)')
  // Server and first client render use the stacked layout (works everywhere);
  // wide, motion-tolerant screens upgrade to the pinned journey after mount.
  return wide && !reduced ? <Pinned items={items} /> : <Stacked items={[...items].reverse()} />
}
