/**
 * SectionHeader — the chapter card for each stop on the walkthrough.
 *
 * A giant faint chapter number sits behind the title, the vermillion band
 * paints itself left-to-right and the description rises in word by word as the
 * chapter arrives.
 *
 * FAIL-SAFE: everything is visible in the server HTML. Only a header that is
 * OFF-screen when JS mounts gets the `sh-wait` class (hidden pre-animation
 * state); it is swapped for `sh-in` when scrolled into view, with a 2.5s
 * timeout as a hard guarantee. No JS, broken hydration or reduced motion all
 * mean: plain, visible header. (The previous `whileInView` version server-
 * rendered opacity 0, which blanked the page when hydration failed.)
 */

'use client'

import { Fragment, useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'

interface SectionHeaderProps {
  terminalPath: string
  title: string
  description?: string | React.ReactNode
  className?: string
  /** Walkthrough chapter marker, "<number> · <name>", e.g. "03 · Skills". */
  chapter?: string
  /** Retained for API compatibility with existing call sites. */
  isInView?: boolean
}

/** Splits plain-string descriptions into words so they can rise in sequence. */
function Words({ text }: { text: string }) {
  return (
    <>
      {/* The space sits OUTSIDE each word: a trailing space inside an
          inline-block collapses, which glued the words together. */}
      {text.split(' ').map((w, i, all) => (
        <Fragment key={i}>
          <span className="sh-word" style={{ '--i': i } as React.CSSProperties}>
            {w}
          </span>
          {i < all.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </>
  )
}

export function SectionHeader({ terminalPath, title, description, className, chapter }: SectionHeaderProps) {
  const [number, name] = chapter ? chapter.split(' · ') : []
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const el = ref.current
    if (!el || reduced || typeof IntersectionObserver === 'undefined') return
    const box = el.getBoundingClientRect()
    if (box.top < window.innerHeight && box.bottom > 0) return

    el.classList.add('sh-wait')
    const show = () => {
      el.classList.remove('sh-wait')
      el.classList.add('sh-in')
      io.disconnect()
      window.clearTimeout(failsafe)
    }
    const io = new IntersectionObserver(([e]) => e.isIntersecting && show(), {
      rootMargin: '0px 0px -15% 0px',
    })
    const failsafe = window.setTimeout(show, 2500)
    io.observe(el)
    return () => {
      io.disconnect()
      window.clearTimeout(failsafe)
    }
  }, [reduced])

  return (
    <div ref={ref} className={cn('relative mb-10 text-center sm:mb-14', className)}>
      {number && (
        <span
          aria-hidden="true"
          className="chapter-number pointer-events-none absolute left-1/2 top-1/2 -z-10 -translate-x-1/2 -translate-y-1/2 select-none font-mono text-[9rem] font-black leading-none tracking-tighter text-sumi/[0.05] sm:text-[13rem]"
        >
          {number}
        </span>
      )}
      {name && (
        <p className="sh-kicker mb-3 font-mono text-[11px] font-semibold uppercase tracking-[0.35em] text-vermillion">
          Chapter {number} — {name}
        </p>
      )}

      <div className="sh-kicker mb-5 flex items-center justify-center gap-2.5">
        <span className="hanko-seal h-6 w-6 font-mono text-[10px] font-bold leading-none">
          {number ?? 'FK'}
        </span>
        <code className="font-mono text-xs tracking-wide text-muted sm:text-sm">{terminalPath}</code>
      </div>

      <h2 className="mb-5 text-3xl font-bold sm:text-4xl lg:text-5xl">
        <span className="brush-band sh-band">
          <span className="sh-title">{title}</span>
        </span>
      </h2>

      <div className="brush-rule mx-auto mb-5 w-28" />

      {description && (
        <p className="mx-auto max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          {typeof description === 'string' ? <Words text={description} /> : description}
        </p>
      )}
    </div>
  )
}
