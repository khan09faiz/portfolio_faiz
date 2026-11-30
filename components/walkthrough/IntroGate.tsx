/**
 * IntroGate — the opening of the walkthrough.
 *
 * An enso brushes itself around the name, an FK seal stamps down, then two
 * shoji panels slide apart onto the site. ~2.3s, once per browser session.
 *
 * WHY IT IS BUILT LIKE THIS
 *  - Pure CSS animation, present in the server HTML. If JS is slow, broken or
 *    disabled the gate still opens and then removes itself (visibility:hidden
 *    at the end of the animation). It can never strand a visitor.
 *  - The name is painted at full opacity from the first frame, so it is the
 *    Largest Contentful Paint candidate immediately — the intro costs no LCP.
 *  - Repeat views in the same session skip it: an inline script in <head>
 *    (INTRO_SCRIPT below) sets html[data-intro="seen"] before first paint.
 *  - prefers-reduced-motion hides it entirely (globals.css).
 *  - Click, tap or any key skips it.
 */

'use client'

import { useEffect, useRef } from 'react'
import { INTRO_KEY } from './intro-script'

export function IntroGate({ name }: { name: string }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    try {
      sessionStorage.setItem(INTRO_KEY, '1')
    } catch {
      /* private mode — the intro simply plays again next time */
    }

    const skip = () => el.classList.add('intro-skip')
    window.addEventListener('keydown', skip, { once: true })
    el.addEventListener('pointerdown', skip, { once: true })
    return () => {
      window.removeEventListener('keydown', skip)
      el.removeEventListener('pointerdown', skip)
    }
  }, [])

  return (
    <div ref={ref} className="intro-gate" aria-hidden="true">
      <div className="intro-door intro-door-left" />
      <div className="intro-door intro-door-right" />

      <div className="intro-content">
        <svg viewBox="0 0 200 200" className="intro-enso">
          <circle
            cx="100"
            cy="100"
            r="84"
            fill="none"
            strokeWidth="9"
            strokeLinecap="round"
            pathLength={1}
          />
        </svg>
        <p className="intro-name">{name}</p>
        <p className="intro-sub">AI / ML Engineer</p>
        <span className="intro-seal">FK</span>
        <p className="intro-hint">click to enter</p>
      </div>
    </div>
  )
}
