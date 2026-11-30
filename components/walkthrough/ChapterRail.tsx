/**
 * ChapterRail — the guide down the right edge of the walkthrough.
 *
 * Six kanji stations joined by a brush line that fills with ink as you scroll.
 * The current chapter is stamped in vermillion; hovering a station names it;
 * clicking travels there. Desktop only — on small screens the header menu is
 * the navigation and a rail would cover content.
 */

'use client'

import { useEffect, useRef, useState } from 'react'

export const CHAPTERS = [
  { id: 'prologue', kanji: '序', label: 'Prologue' },
  { id: 'projects', kanji: '作', label: 'Works' },
  { id: 'skills', kanji: '技', label: 'Skills' },
  { id: 'timeline', kanji: '道', label: 'The Path' },
  { id: 'github', kanji: '碼', label: 'Code' },
  { id: 'contact', kanji: '縁', label: 'Connect' },
] as const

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

  const go = (id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    const top = id === 'prologue' ? 0 : el.getBoundingClientRect().top + window.scrollY - 72
    window.scrollTo({ top, behavior: 'smooth' })
  }

  return (
    <nav
      aria-label="Chapters"
      className="fixed right-5 top-1/2 z-40 hidden -translate-y-1/2 xl:block"
    >
      <div ref={railRef} className="relative flex flex-col items-center gap-5 py-2">
        {/* Brush line, empty then ink-filled by scroll progress */}
        <span aria-hidden="true" className="absolute bottom-4 top-4 w-[2px] rounded bg-sumi/10" />
        <span
          aria-hidden="true"
          className="chapter-rail-fill absolute bottom-4 top-4 w-[2px] rounded bg-vermillion/70"
        />

        {CHAPTERS.map((c) => {
          const on = current === c.id
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => go(c.id)}
              aria-current={on ? 'step' : undefined}
              className="group relative flex items-center"
            >
              <span
                className={`pointer-events-none absolute right-11 whitespace-nowrap rounded-md bg-sumi px-2 py-1 font-mono text-[11px] text-paper transition-all ${
                  on ? 'opacity-100' : 'translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-100'
                }`}
              >
                {c.label}
              </span>
              <span
                className={`relative grid h-8 w-8 place-items-center rounded-[3px] text-sm font-bold transition-all duration-300 ${
                  on
                    ? '-rotate-6 scale-110 bg-vermillion text-paper shadow-md'
                    : 'border border-sumi/15 bg-paper-raised text-sumi/60 group-hover:border-vermillion group-hover:text-vermillion'
                }`}
              >
                {c.kanji}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
