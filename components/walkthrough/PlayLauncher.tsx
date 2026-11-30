/**
 * PlayLauncher — a floating "Play Bug Slayer" chip, so the game is one tap
 * away from anywhere instead of only for people who scroll to chapter 06.
 *
 * Appears once the visitor has scrolled past the first screen, hides while
 * the Dojo itself is on screen, and shows the visitor's personal best as a
 * nudge. Tapping glides to the Dojo and starts a run. A visitor arriving on a
 * challenge link (?beat=N) sees "Beat N" instead.
 */

'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Swords } from 'lucide-react'
import { scrollToId } from '@/lib/scroll'

export function PlayLauncher() {
  const [mounted, setMounted] = useState(false)
  const [show, setShow] = useState(false)
  const [label, setLabel] = useState('Play Bug Slayer')

  useEffect(() => {
    const t = window.setTimeout(() => {
      setMounted(true)
      const beat = Number(new URLSearchParams(window.location.search).get('beat'))
      let best = 0
      try {
        best = Number(localStorage.getItem('faiz-dojo-best') ?? 0)
      } catch {
        /* ignore */
      }
      if (beat > 0) setLabel(`Beat ${beat} in Bug Slayer`)
      else if (best > 0) setLabel(`Bug Slayer · best ${best}`)
    }, 0)

    let frame = 0
    const update = () => {
      frame = 0
      const dojo = document.getElementById('dojo')
      const r = dojo?.getBoundingClientRect()
      const dojoVisible = r ? r.top < window.innerHeight * 0.8 && r.bottom > window.innerHeight * 0.2 : false
      setShow(window.scrollY > window.innerHeight * 0.8 && !dojoVisible)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    update()
    return () => {
      window.clearTimeout(t)
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  if (!mounted) return null

  return createPortal(
    <AnimatePresence>
      {show && (
        <motion.button
          key="play"
          type="button"
          initial={{ opacity: 0, y: 16, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28 }}
          onClick={() => {
            // Flag first: if the game chunk is not loaded yet, it starts itself
            // on mount; if it is, the event starts it.
            ;(window as unknown as { __dojoPending?: boolean }).__dojoPending = true
            // Land on the game itself, not the chapter heading above it.
            scrollToId('dojo-game')
            window.setTimeout(() => window.dispatchEvent(new Event('dojo-start')), 1400)
          }}
          className="fixed bottom-5 left-1/2 z-[45] inline-flex items-center gap-2 rounded-full bg-vermillion px-4 py-2.5 text-sm font-bold text-paper shadow-[0_10px_30px_-8px_rgb(var(--vermillion)/0.7)] hover:bg-sumi md:bottom-6"
          style={{ x: '-50%' }}
        >
          <Swords className="h-4 w-4" />
          {label}
        </motion.button>
      )}
    </AnimatePresence>,
    document.body
  )
}
