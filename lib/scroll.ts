/**
 * One way to move the page, used by every nav button, the chapter rail and the
 * command palette — so all of them glide through Lenis when it is running and
 * fall back to native smooth scrolling when it is not (reduced motion, touch).
 */

import type Lenis from 'lenis'

declare global {
  interface Window {
    __lenis?: Lenis
  }
}

const HEADER_OFFSET = 72

export function scrollToId(id: string) {
  if (typeof window === 'undefined') return
  const clean = id.replace(/^\/?#?/, '')
  const el = clean ? document.getElementById(clean) : null
  const top = !el || clean === 'prologue' ? 0 : el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET

  if (window.__lenis) {
    window.__lenis.scrollTo(top, { duration: 1.4 })
  } else {
    window.scrollTo({ top, behavior: 'smooth' })
  }
}
