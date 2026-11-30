'use client'

import { useEffect, useRef } from 'react'
import { useReducedMotion } from './useReducedMotion'

interface TiltOptions {
  /** Maximum rotation in degrees at the card's edge. */
  max?: number
  /** Lift toward the viewer while hovered, in px. */
  lift?: number
}

/**
 * Pointer-driven 3D tilt.
 *
 * Writes `transform` straight onto the element inside requestAnimationFrame —
 * no React state, so moving the mouse never re-renders the card. It also sets
 * --tilt-x / --tilt-y (0–100%) so a card can place a glare highlight under the
 * pointer in CSS.
 *
 * Off for reduced motion and for coarse pointers: on a touch screen a tilt
 * fires on tap and then sticks, which reads as a bug rather than depth.
 *
 * NOTE: apply this to an inner element, never to a section. A transform makes
 * the element the containing block for `position: fixed` descendants (see
 * AGENTS.md §5), which would trap any modal rendered inside it.
 */
export function useTilt<T extends HTMLElement>({ max = 8, lift = 6 }: TiltOptions = {}) {
  const ref = useRef<T>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const el = ref.current
    if (!el || reduced) return
    if (!window.matchMedia('(pointer: fine)').matches) return

    let frame = 0
    let px = 0.5
    let py = 0.5

    const apply = () => {
      frame = 0
      const rx = (0.5 - py) * max * 2
      const ry = (px - 0.5) * max * 2
      el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateZ(${lift}px)`
      el.style.setProperty('--tilt-x', `${(px * 100).toFixed(1)}%`)
      el.style.setProperty('--tilt-y', `${(py * 100).toFixed(1)}%`)
    }

    const onMove = (e: PointerEvent) => {
      const box = el.getBoundingClientRect()
      px = (e.clientX - box.left) / box.width
      py = (e.clientY - box.top) / box.height
      if (!frame) frame = requestAnimationFrame(apply)
    }

    const onLeave = () => {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
      el.style.transform = ''
    }

    el.style.transition = 'transform 180ms ease-out'
    el.style.willChange = 'transform'
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
      el.style.transform = ''
      el.style.willChange = ''
    }
  }, [max, lift, reduced])

  return ref
}
