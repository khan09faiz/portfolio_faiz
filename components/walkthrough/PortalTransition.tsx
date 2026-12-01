/**
 * PortalTransition — moving between pages feels like stepping through a door
 * into another dimension, not like a page load.
 *
 * Anyone calls `enterPortal('/dojo', { x, y, label })`. An ink disc spreads
 * from the click point until it fills the screen (with the destination's
 * kanji and name painted in the middle), the route changes underneath it, and
 * once the new page has rendered the disc drains away from the centre,
 * revealing it.
 *
 * Reduced motion: no animation, just the navigation.
 * Fail-safe: the overlay always clears itself after a few seconds, so a slow
 * or failed navigation can never leave the screen covered.
 */

'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { PORTAL_EVENT, type PortalDetail } from '@/lib/portal'
import { jumpToId } from '@/lib/scroll'


const OPEN_MS = 650
const CLOSE_MS = 700

export function PortalTransition() {
  const router = useRouter()
  const pathname = usePathname()
  const [portal, setPortal] = useState<(PortalDetail & { phase: 'open' | 'hold' | 'close' }) | null>(null)
  const discRef = useRef<HTMLDivElement>(null)
  const fromPath = useRef<string | null>(null)

  useEffect(() => {
    const onEnter = (e: Event) => {
      const d = (e as CustomEvent<PortalDetail>).detail
      if (!d?.href) return
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const target = new URL(d.href, window.location.href)
      const samePage = target.pathname === window.location.pathname
      if (reduce || samePage) {
        router.push(d.href)
        return
      }
      fromPath.current = window.location.pathname
      setPortal({ ...d, x: d.x ?? window.innerWidth / 2, y: d.y ?? window.innerHeight / 2, phase: 'open' })
    }
    window.addEventListener(PORTAL_EVENT, onEnter)
    return () => window.removeEventListener(PORTAL_EVENT, onEnter)
  }, [router])

  // OPEN: spread the ink, then navigate underneath it.
  useEffect(() => {
    if (portal?.phase !== 'open') return
    const disc = discRef.current
    if (!disc) return
    const r = Math.hypot(Math.max(portal.x!, window.innerWidth - portal.x!), Math.max(portal.y!, window.innerHeight - portal.y!))
    const anim = disc.animate(
      [{ clipPath: `circle(0px at ${portal.x}px ${portal.y}px)` }, { clipPath: `circle(${r + 40}px at ${portal.x}px ${portal.y}px)` }],
      { duration: OPEN_MS, easing: 'cubic-bezier(.7,0,.25,1)', fill: 'forwards' }
    )
    anim.onfinish = () => {
      setPortal((p) => (p ? { ...p, phase: 'hold' } : p))
      router.push(portal.href)
    }
    // Never leave the screen covered.
    const failsafe = window.setTimeout(() => setPortal((p) => (p ? { ...p, phase: 'close' } : p)), 4000)
    return () => window.clearTimeout(failsafe)
  }, [portal?.phase, portal?.href, portal?.x, portal?.y, router])

  // HOLD → CLOSE once the new route has rendered.
  useEffect(() => {
    if (portal?.phase !== 'hold') return
    if (pathname === fromPath.current) return
    // Arriving at a section ('/#dojo'): land on it while still covered, then
    // again just before revealing, in case late content shifted the layout.
    const hash = window.location.hash
    const land = () => hash && jumpToId(hash)
    const t1 = window.setTimeout(land, 60)
    const t = window.setTimeout(() => {
      land()
      setPortal((p) => (p ? { ...p, phase: 'close' } : p))
    }, hash ? 450 : 120)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t)
    }
  }, [pathname, portal?.phase])

  // CLOSE: drain the ink from the centre outward.
  useEffect(() => {
    if (portal?.phase !== 'close') return
    const disc = discRef.current
    if (!disc) return
    const anim = disc.animate(
      [
        { clipPath: 'circle(150% at 50% 50%)', opacity: 1 },
        { clipPath: 'circle(0% at 50% 50%)', opacity: 1 },
      ],
      { duration: CLOSE_MS, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' }
    )
    anim.onfinish = () => setPortal(null)
  }, [portal?.phase])

  if (!portal) return null

  return (
    <div
      ref={discRef}
      aria-hidden="true"
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-sumi text-paper"
      style={{ clipPath: `circle(0px at ${portal.x}px ${portal.y}px)` }}
    >
      {portal.kanji && (
        <span className="portal-kanji select-none font-serif text-[22vmin] font-bold leading-none text-vermillion">
          {portal.kanji}
        </span>
      )}
      {portal.label && (
        <span className="portal-label mt-3 font-mono text-xs uppercase tracking-[0.5em] text-paper/80">{portal.label}</span>
      )}
    </div>
  )
}
