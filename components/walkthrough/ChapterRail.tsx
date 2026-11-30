/**
 * ChapterRail — the guide down the right edge of the walkthrough.
 *
 * Six numbered stations joined by a brush line that fills with ink as you
 * scroll. The current chapter is stamped in vermillion and named; hovering any
 * station names it; clicking glides there. Desktop only — on small screens the
 * header menu is the navigation and a rail would cover content.
 */

'use client'

import { useEffect, useRef, useState } from 'react'
import { scrollToId } from '@/lib/scroll'

export const CHAPTERS = [
  { id: 'prologue', label: 'Prologue' },
  { id: 'projects', label: 'Works' },
  { id: 'skills', label: 'Skills' },
  { id: 'timeline', label: 'The Path' },
  { id: 'github', label: 'Code' },
  { id: 'ask', label: 'Ask' },
  { id: 'dojo', label: 'Dojo' },
  { id: 'contact', label: 'Connect' },
] as const

export const chapterNumber = (i: number) => String(i + 1).padStart(2, '0')

export function ChapterRail() {
  const [current, setCurrent] = useState<string>('prologue')
  const railRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const doc = document.documentElement
      const max = doc.scrollHeight - window.innerHeight
      railRef.current?.style.setProperty('--progress', String(max > 0 ? window.scrollY / max : 0))

      // The current chapter is the last one whose top has passed 40% of the viewport.
      const line = window.innerHeight * 0.4
      let found: string = CHAPTERS[0].id
      for (const c of CHAPTERS) {
        const el = document.getElementById(c.id)
        if (el && el.getBoundingClientRect().top <= line) found = c.id
      }
      setCurrent(found)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <nav aria-label="Chapters" className="fixed right-5 top-1/2 z-40 hidden -translate-y-1/2 xl:block">
      <div ref={railRef} className="relative flex flex-col items-center gap-5 py-2">
        <span aria-hidden="true" className="absolute bottom-4 top-4 w-[2px] rounded bg-sumi/10" />
        <span
          aria-hidden="true"
          className="chapter-rail-fill absolute bottom-4 top-4 w-[2px] rounded bg-vermillion/70"
        />

        {CHAPTERS.map((c, i) => {
          const on = current === c.id
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => scrollToId(c.id)}
              aria-current={on ? 'step' : undefined}
              aria-label={`Chapter ${i + 1}: ${c.label}`}
              className="group relative flex items-center"
            >
              <span
                className={`pointer-events-none absolute right-11 whitespace-nowrap rounded-md bg-sumi px-2 py-1 font-mono text-[11px] text-paper transition-all duration-300 ${
                  on ? 'opacity-100' : 'translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-100'
                }`}
              >
                {c.label}
              </span>
              <span
                className={`relative grid h-8 w-8 place-items-center rounded-[3px] font-mono text-[11px] font-bold transition-all duration-300 ${
                  on
                    ? '-rotate-6 scale-110 bg-vermillion text-paper shadow-md'
                    : 'border border-sumi/15 bg-paper-raised text-sumi/60 group-hover:border-vermillion group-hover:text-vermillion'
                }`}
              >
                {chapterNumber(i)}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
