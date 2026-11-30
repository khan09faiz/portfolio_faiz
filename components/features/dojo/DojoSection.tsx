/**
 * DojoSection — chapter 07. A breather before the contact form: a small game
 * that is pure fun but still on-brand (bugs, production, a katana).
 * The game chunk is only fetched when the section nears the viewport.
 */

'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { SectionHeader } from '@/components/ui/SectionHeader'

const BugSlayer = dynamic(() => import('./BugSlayer').then((m) => ({ default: m.BugSlayer })), {
  ssr: false,
  loading: () => <div className="h-[460px] rounded-2xl border border-sumi/10 bg-paper-raised sm:h-[520px]" />,
})

export function DojoSection() {
  const ref = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      const t = window.setTimeout(() => setNear(true), 0)
      return () => window.clearTimeout(t)
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setNear(true)
          io.disconnect()
        }
      },
      { rootMargin: '600px 0px' }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <section id="dojo" className="section-padding">
      <div className="container max-w-5xl">
        <SectionHeader
          chapter="07 · Dojo"
          terminalPath="~/dojo"
          title="The Dojo"
          description="A breather before we talk. Forty-five seconds, one katana, too many bugs."
        />
        <div ref={ref}>
          {near ? <BugSlayer /> : <div className="h-[460px] rounded-2xl border border-sumi/10 bg-paper-raised sm:h-[520px]" />}
        </div>
      </div>
    </section>
  )
}
