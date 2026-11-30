/**
 * SealPassport — the walkthrough as a collection.
 *
 * The first time a visitor reaches each chapter, a seal stamps in at the top
 * of the screen ("Seal 3 of 8 · Skills"). Collect all of them and the page
 * celebrates: a big FK stamp, a burst of sakura petals and a resume link.
 *
 * Progress lives in sessionStorage — a fresh visit is a fresh walk. Toasts are
 * aria-live so screen readers hear the progress too.
 */

'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Download, X } from 'lucide-react'
import { CHAPTERS, chapterNumber } from './ChapterRail'
import { openResumes } from './ResumePicker'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'

const KEY = 'faiz-seals'

export function SealPassport() {
  const [toast, setToast] = useState<{ n: number; label: string; count: number } | null>(null)
  const [done, setDone] = useState(false)
  const [mounted, setMounted] = useState(false)
  const seen = useRef<Set<string>>(new Set())
  const reduced = useReducedMotion()

  useEffect(() => {
    try {
      seen.current = new Set(JSON.parse(sessionStorage.getItem(KEY) ?? '[]'))
    } catch {
      seen.current = new Set()
    }
    const t0 = window.setTimeout(() => setMounted(true), 0)
    // The prologue is seen on arrival; don't toast it, just record it.
    seen.current.add('prologue')

    let hide = 0
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          const id = e.target.id
          if (seen.current.has(id)) continue
          seen.current.add(id)
          try {
            sessionStorage.setItem(KEY, JSON.stringify([...seen.current]))
          } catch {
            /* ignore */
          }
          const i = CHAPTERS.findIndex((c) => c.id === id)
          const count = CHAPTERS.filter((c) => seen.current.has(c.id)).length
          setToast({ n: i, label: CHAPTERS[i]?.label ?? id, count })
          window.clearTimeout(hide)
          hide = window.setTimeout(() => setToast(null), 2200)
          if (count === CHAPTERS.length) window.setTimeout(() => setDone(true), 900)
        }
      },
      // A chapter counts once its top third is on screen.
      { threshold: 0, rootMargin: '0px 0px -60% 0px' }
    )
    for (const c of CHAPTERS) {
      const el = document.getElementById(c.id)
      if (el) io.observe(el)
    }
    return () => {
      window.clearTimeout(t0)
      window.clearTimeout(hide)
      io.disconnect()
    }
  }, [])

  if (!mounted) return null

  const petals = reduced ? [] : Array.from({ length: 36 }, (_, i) => i)

  return createPortal(
    <>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-20 z-[70] flex justify-center">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.label}
              initial={{ opacity: 0, y: -14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              className="flex items-center gap-3 rounded-full border border-sumi/10 bg-paper-raised/95 py-1.5 pl-1.5 pr-4 shadow-lg backdrop-blur"
            >
              <motion.span
                initial={{ scale: 2.2, rotate: -25, opacity: 0 }}
                animate={{ scale: 1, rotate: -6, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 520, damping: 16, delay: 0.08 }}
                className="grid h-8 w-8 place-items-center rounded-[3px] bg-vermillion font-mono text-[11px] font-black text-paper shadow"
              >
                {chapterNumber(toast.n)}
              </motion.span>
              <span className="text-xs font-semibold text-sumi">
                Seal {toast.count} of {CHAPTERS.length} · {toast.label}
              </span>
              <span className="flex gap-0.5">
                {CHAPTERS.map((c, i) => (
                  <span key={c.id} className={`h-1.5 w-1.5 rounded-full ${i < toast.count ? 'bg-vermillion' : 'bg-sumi/15'}`} />
                ))}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {done && (
          <motion.div
            key="complete"
            className="fixed inset-0 z-[95] flex items-center justify-center bg-sumi/50 p-6 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDone(false)}
          >
            {petals.map((i) => (
              <span
                key={i}
                aria-hidden="true"
                className="petal-burst"
                style={
                  {
                    '--a': `${(i / petals.length) * 360}deg`,
                    '--d': `${180 + ((i * 53) % 220)}px`,
                    '--r': `${(i * 97) % 360}deg`,
                    animationDelay: `${(i % 6) * 40}ms`,
                  } as React.CSSProperties
                }
              />
            ))}
            <motion.div
              role="dialog"
              aria-label="Walkthrough complete"
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 22 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-sm rounded-2xl border border-sumi/10 bg-paper-raised p-7 text-center shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setDone(false)}
                aria-label="Close"
                className="absolute right-3 top-3 rounded-md p-1 text-muted hover:text-vermillion"
              >
                <X className="h-4 w-4" />
              </button>
              <motion.div
                initial={{ scale: 3, rotate: -30, opacity: 0 }}
                animate={{ scale: 1, rotate: -8, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 14, delay: 0.15 }}
                className="mx-auto grid h-20 w-20 place-items-center rounded-md bg-vermillion font-mono text-2xl font-black text-paper shadow-[0_8px_24px_rgb(var(--vermillion)/0.45)]"
              >
                FK
              </motion.div>
              <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.3em] text-vermillion">All {CHAPTERS.length} seals</p>
              <h3 className="mt-1 text-2xl font-bold text-sumi">You walked the whole path.</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Thanks for the time. If you got this far, we should probably talk.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDone(false)
                  openResumes()
                }}
                className="press-ink mt-6 inline-flex items-center gap-2 rounded-lg bg-sumi px-5 py-3 text-sm font-semibold text-paper transition-colors hover:bg-vermillion"
              >
                <Download className="h-4 w-4" />
                Take my resume with you
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body
  )
}
