/**
 * Page-to-page navigation through the PortalTransition overlay
 * (components/walkthrough/PortalTransition.tsx, mounted in PublicChrome).
 */

export const PORTAL_EVENT = 'portal-enter'

export interface PortalDetail {
  href: string
  /** Where the ink starts spreading from — usually the click point. */
  x?: number
  y?: number
  label?: string
  kanji?: string
}

/** Pages that are their own "dimension", with the art shown while entering. */
export const DIMENSIONS: Record<string, { label: string; kanji: string }> = {
  '/': { label: 'The Path', kanji: '道' },
  // Plain ink: the Dojo's own entrance (ShrineIntro) starts from black.
  '/dojo': { label: '', kanji: '' },
  '/dojo/bug-slayer': { label: 'Bug Slayer', kanji: '斬' },
}

/** Navigate through the portal. Safe to call from anywhere on the client. */
export function enterPortal(href: string, opts: Omit<PortalDetail, 'href'> = {}) {
  if (typeof window === 'undefined') return
  const path = new URL(href, window.location.href).pathname
  const art = DIMENSIONS[path] ?? {}
  window.dispatchEvent(new CustomEvent<PortalDetail>(PORTAL_EVENT, { detail: { href, ...art, ...opts } }))
}

/** Click point of a mouse/pointer event, for the portal origin. */
export function originOf(e?: { clientX: number; clientY: number } | null) {
  return e && (e.clientX || e.clientY) ? { x: e.clientX, y: e.clientY } : {}
}
