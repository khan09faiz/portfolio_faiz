/**
 * SmoothScroll — inertial, eased page scrolling (Lenis).
 *
 * The page still scrolls natively underneath (Lenis animates window.scrollTo),
 * so position: sticky, IntersectionObserver, Framer's useScroll and the browser
 * find-in-page all keep working.
 *
 * Off for prefers-reduced-motion. Touch devices keep their native momentum
 * (Lenis leaves touch alone by default). Scroll areas that must scroll on
 * their own — modals, the mobile menu — carry `data-lenis-prevent`.
 */

'use client'

import { useEffect } from 'react'
import Lenis from 'lenis'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'

export function SmoothScroll() {
  const reduced = useReducedMotion()

  useEffect(() => {
    if (reduced) return

    const lenis = new Lenis({
      // lerp-based smoothing glides continuously instead of in per-tick bursts.
      lerp: 0.085,
      wheelMultiplier: 1,
      anchors: false,
    })
    window.__lenis = lenis

    let frame = 0
    const raf = (time: number) => {
      lenis.raf(time)
      frame = requestAnimationFrame(raf)
    }
    frame = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(frame)
      lenis.destroy()
      if (window.__lenis === lenis) delete window.__lenis
    }
  }, [reduced])

  return null
}
