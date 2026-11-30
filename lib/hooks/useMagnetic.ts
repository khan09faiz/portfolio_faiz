'use client'

import { useEffect, useRef } from 'react'
import { useReducedMotion } from './useReducedMotion'

/**
 * Magnetic pull: the element leans toward the pointer while it is near, then
 * springs back. Apply to a WRAPPER around a button (its own :active transform
 * stays untouched). Fine pointers only; off for reduced motion.
 */
export function useMagnetic<T extends HTMLElement>(strength = 0.35) {
  const ref = useRef<T>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const el = ref.current
    if (!el || reduced || !window.matchMedia('(pointer: fine)').matches) return

    let frame = 0
    let tx = 0
    let ty = 0

    const onMove = (e: PointerEvent) => {
      const b = el.getBoundingClientRect()
      tx = (e.clientX - (b.left + b.width / 2)) * strength
      ty = (e.clientY - (b.top + b.height / 2)) * strength
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0
          el.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`
        })
    }
    const onLeave = () => {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
      el.style.transform = ''
    }

    el.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
      el.style.transform = ''
    }
  }, [strength, reduced])

  return ref
}
