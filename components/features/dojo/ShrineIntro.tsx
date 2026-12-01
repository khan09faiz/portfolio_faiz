/**
 * ShrineIntro — the "domain expansion" that opens the Dojo.
 *
 * Original animation (no third-party footage or art): the screen is black, a
 * seam of red light splits it, a blood-red sky floods in behind a rising moon,
 * a shrine climbs out of the ink with a torii in front of it, 道場 is stamped
 * down with a jolt — and then the camera passes through the gate into the Dojo.
 *
 * ~3.5 s, pure CSS keyframes (globals.css, `si-*`). Click, tap, Esc or "Skip"
 * ends it at once. Reduced motion: not shown at all.
 */

'use client'

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(QUERY)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}
/**
 * Unlike the shared useReducedMotion (which assumes "reduced" on the server),
 * this assumes motion on the server: the intro must already cover the page in
 * the server HTML, or a direct visit to /dojo flashes the hall first.
 */
const useReduced = () =>
  useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false)

const LENGTH_MS = 3500

export function ShrineIntro() {
  const reduced = useReduced()
  const [on, setOn] = useState(true)
  const done = useCallback(() => setOn(false), [])

  useEffect(() => {
    if (!on || reduced) return
    const t = window.setTimeout(done, LENGTH_MS)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') done()
    }
    window.addEventListener('keydown', onKey)
    const lenis = window.__lenis
    lenis?.stop()
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('keydown', onKey)
      lenis?.start()
    }
  }, [on, reduced, done])

  if (!on || reduced) return null

  return (
    <div
      role="presentation"
      onClick={done}
      className="si-root fixed inset-0 z-[85] cursor-pointer overflow-hidden bg-black"
    >
      {/* sky, revealed through the seam */}
      <div className="si-sky absolute inset-0" />
      <div className="si-seam absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2" />

      <svg viewBox="0 0 1000 600" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <circle className="si-moon" cx="500" cy="210" r="150" fill="var(--si-moon)" />
        <circle className="si-moon" cx="500" cy="210" r="150" fill="none" stroke="var(--si-blood)" strokeWidth="3" opacity="0.6" />

        <g className="si-ripples" fill="none" stroke="var(--si-blood)" strokeWidth="2">
          <ellipse cx="500" cy="540" rx="200" ry="14" />
          <ellipse cx="500" cy="540" rx="330" ry="22" />
          <ellipse cx="500" cy="540" rx="470" ry="30" />
        </g>

        <g className="si-shrine" fill="var(--si-ink)">
          <path d="M 300 525 L 700 525 L 680 492 L 320 492 Z" />
          <rect x="360" y="398" width="14" height="96" />
          <rect x="440" y="398" width="14" height="96" />
          <rect x="546" y="398" width="14" height="96" />
          <rect x="626" y="398" width="14" height="96" />
          <path d="M 240 382 C 330 372 400 352 500 326 C 600 352 670 372 760 382 L 728 404 L 272 404 Z" />
          <rect x="405" y="300" width="190" height="60" />
          <path d="M 320 292 C 390 282 440 262 500 232 C 560 262 610 282 680 292 L 652 308 L 348 308 Z" />
          <rect x="496" y="196" width="8" height="40" />
          <rect x="0" y="520" width="1000" height="80" />
        </g>

        <g className="si-torii" fill="var(--si-ink)">
          <path d="M 150 600 L 172 236 L 196 236 L 186 600 Z" />
          <path d="M 850 600 L 828 236 L 804 236 L 814 600 Z" />
          <path d="M 90 214 C 300 238 700 238 910 214 L 916 244 C 700 266 300 266 84 244 Z" />
          <rect x="140" y="282" width="720" height="18" />
          <rect x="488" y="246" width="24" height="40" />
        </g>
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="si-stamp select-none font-serif text-[24vmin] font-black leading-none si-bone">
          道場
        </span>
        <span className="si-label mt-4 font-mono text-[11px] uppercase tracking-[0.6em] si-bone opacity-80">
          Domain · The Dojo
        </span>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          done()
        }}
        className="absolute bottom-6 right-6 rounded-full border border-white/25 px-4 py-1.5 font-mono text-[11px] uppercase tracking-widest text-white/80 hover:border-white hover:text-white"
      >
        Skip
      </button>
    </div>
  )
}
