/**
 * One way to move the page, used by every nav button, the chapter rail and the
 * command palette — so all of them glide through Lenis when it is running and
 * fall back to native smooth scrolling when it is not (reduced motion, touch).
 */

import type Lenis from 'lenis'
import { enterPortal, originOf } from './portal'

declare global {
  interface Window {
    __lenis?: Lenis
  }
}

const HEADER_OFFSET = 72

/**
 * Accepts a section id ('projects', '#projects', '/#projects') or a page path
 * ('/dojo'). Pages, and sections that live on another page, are reached
 * through the portal transition; sections on this page are glided to.
 */
export function scrollToId(id: string, origin?: { clientX: number; clientY: number } | null) {
  if (typeof window === 'undefined') return
  // A page of its own, e.g. '/dojo'.
  if (/^\/[^#]/.test(id)) {
    enterPortal(id, originOf(origin))
    return
  }
  const clean = id.replace(/^\/?#?/, '')
  const el = clean ? document.getElementById(clean) : null
  // A home-page section while we are on another page: go home first.
  // '/#x' always means the home page; a bare 'x' only when it is not here.
  if (window.location.pathname !== '/' && (id.startsWith('/#') || !el)) {
    enterPortal(clean && clean !== 'prologue' ? `/#${clean}` : '/', originOf(origin))
    return
  }
  const top = !el || clean === 'prologue' ? 0 : el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET

  if (window.__lenis) {
    window.__lenis.scrollTo(top, { duration: 1.4 })
  } else {
    window.scrollTo({ top, behavior: 'smooth' })
  }
}

/** Jump (no glide) to a section — used under the portal overlay on arrival. */
export function jumpToId(id: string) {
  if (typeof window === 'undefined') return
  const el = document.getElementById(id.replace(/^\/?#?/, ''))
  if (!el) return
  const top = el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET
  if (window.__lenis) window.__lenis.scrollTo(top, { immediate: true, force: true })
  else window.scrollTo({ top, behavior: 'instant' as ScrollBehavior })
}
