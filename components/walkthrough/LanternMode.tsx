/**
 * LanternMode — night falls over the paper and the cursor becomes a lantern.
 *
 * A single fixed overlay painted with a radial gradient whose centre follows
 * the pointer (CSS variables, written in rAF — no React re-renders). The
 * overlay never takes pointer events, so the page stays fully usable.
 *
 * Toggle: the lantern button (bottom-right), the command palette, or "L".
 * Remembered per browser. Touch: the light follows your finger. Reduced
 * motion: the light snaps rather than glides (it only moves when you do).
 */

'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Lamp, LampDesk } from 'lucide-react'

const KEY = 'faiz-lantern'

export function toggleLantern() {
  window.dispatchEvent(new Event('toggle-lantern'))
}

export function LanternMode() {
  const [on, setOn] = useState(false)
  const [mounted, setMounted] = useState(false)
  const veil = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const t = window.setTimeout(() => {
      setMounted(true)
      try {
        if (localStorage.getItem(KEY) === '1') setOn(true)
      } catch {
        /* storage blocked — default off */
      }
    }, 0)
    const flip = () => setOn((v) => !v)
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      if ((e.key === 'l' || e.key === 'L') && !e.metaKey && !e.ctrlKey && !e.altKey) flip()
    }
    window.addEventListener('toggle-lantern', flip)
    window.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('toggle-lantern', flip)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  useEffect(() => {
    if (!mounted) return
    try {
      localStorage.setItem(KEY, on ? '1' : '0')
    } catch {
      /* ignore */
    }
    document.documentElement.classList.toggle('lantern-on', on)
    if (!on) return

    let frame = 0
    let x = window.innerWidth / 2
    let y = window.innerHeight / 2
    const paint = () => {
      frame = 0
      veil.current?.style.setProperty('--lx', `${x}px`)
      veil.current?.style.setProperty('--ly', `${y}px`)
    }
    const move = (e: PointerEvent) => {
      x = e.clientX
      y = e.clientY
      if (!frame) frame = requestAnimationFrame(paint)
    }
    paint()
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', move, { passive: true })
    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', move)
    }
  }, [on, mounted])

  if (!mounted) return null

  return createPortal(
    <>
      <div ref={veil} aria-hidden="true" className={`lantern-veil ${on ? 'is-on' : ''}`} />
      <button
        type="button"
        onClick={() => setOn((v) => !v)}
        aria-pressed={on}
        aria-label={on ? 'Turn the lights back on' : 'Lantern mode: explore the page by lantern light'}
        title={on ? 'Lights on (L)' : 'Lantern mode (L)'}
        className={`press-ink fixed bottom-5 right-5 z-[85] grid h-11 w-11 place-items-center rounded-full border shadow-lg transition-colors ${
          on
            ? 'border-amber-300/60 bg-sumi text-amber-300 shadow-[0_0_24px_rgba(252,211,77,0.45)]'
            : 'border-sumi/15 bg-paper-raised text-sumi hover:border-vermillion hover:text-vermillion'
        }`}
      >
        {on ? <LampDesk className="h-5 w-5" /> : <Lamp className="h-5 w-5" />}
      </button>
    </>,
    document.body
  )
}
