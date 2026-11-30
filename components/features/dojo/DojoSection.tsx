/**
 * DojoSection — chapter 06. Bug Slayer plus its public leaderboard.
 *
 * The leaderboard shows ONLY name, score and level — role and LinkedIn are
 * stored for the site owner and never sent to the browser (see /api/dojo).
 * The game chunk and the leaderboard fetch both wait until the section nears
 * the viewport.
 */

'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { Crown, Medal } from 'lucide-react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import type { PublicScore } from '@/lib/dojo'
import { badgeFor } from './badges'

const BugSlayer = dynamic(() => import('./BugSlayer').then((m) => ({ default: m.BugSlayer })), {
  ssr: false,
  loading: () => <div className="h-[480px] rounded-2xl border border-sumi/10 bg-paper-raised sm:h-[540px]" />,
})

const MEDAL = ['#B8860B', '#8A8F98', '#A0522D']

function Leaderboard({ top, state }: { top: PublicScore[]; state: 'loading' | 'ready' | 'offline' }) {
  return (
    <aside className="rounded-2xl border border-sumi/10 bg-paper-raised p-4">
      <p className="mb-3 flex items-center gap-2 font-bold text-sumi">
        <Crown className="h-4 w-4 text-vermillion" /> Leaderboard
      </p>
      {state === 'loading' ? (
        <p className="py-6 text-center text-sm text-muted">Loading…</p>
      ) : state === 'offline' ? (
        <p className="py-6 text-center text-sm text-muted">The leaderboard is offline right now.</p>
      ) : top.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">No scores yet — be the first name on the board.</p>
      ) : (
        <ol className="space-y-1.5">
          {top.map((s) => {
            const badge = badgeFor(s.score)
            return (
              <li
                key={`${s.rank}-${s.name}-${s.createdAt}`}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm ${s.rank === 1 ? 'bg-vermillion/[0.07]' : ''}`}
              >
                <span className="w-6 text-center font-mono text-xs font-bold text-muted">
                  {s.rank <= 3 ? <Medal className="mx-auto h-4 w-4" style={{ color: MEDAL[s.rank - 1] }} /> : s.rank}
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold text-sumi">{s.name}</span>
                {badge && (
                  <span className="hidden text-[10px] font-bold sm:inline" style={{ color: badge.color }}>
                    ★
                  </span>
                )}
                <span className="font-mono text-[11px] text-muted">L{s.level}</span>
                <span className="w-10 text-right font-mono font-bold text-sumi">{s.score}</span>
              </li>
            )
          })}
        </ol>
      )}
      <p className="mt-4 border-t border-sumi/10 pt-3 text-[11px] leading-relaxed text-muted">
        Badges: <span style={{ color: '#A0522D' }}>★ 25</span> · <span style={{ color: '#8A8F98' }}>★ 60</span> ·{' '}
        <span style={{ color: '#B8860B' }}>★ 120</span>. Names are checked — keep it clean.
      </p>
    </aside>
  )
}

export function DojoSection() {
  const ref = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  const [top, setTop] = useState<PublicScore[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'offline'>('loading')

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

  useEffect(() => {
    if (!near) return
    let cancelled = false
    fetch('/api/dojo')
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return
        setTop(d.top ?? [])
        setState(d.enabled === false ? 'offline' : 'ready')
      })
      .catch(() => !cancelled && setState('offline'))
    return () => {
      cancelled = true
    }
  }, [near])

  return (
    <section id="dojo" className="section-padding">
      <div className="container max-w-6xl">
        <SectionHeader
          chapter="06 · Dojo"
          terminalPath="~/dojo"
          title="The Dojo"
          description="A breather before we talk. One katana, endless bugs, and it only gets faster. Get your name on the board."
        />
        <div ref={ref} className="grid gap-5 lg:grid-cols-[1fr_19rem]">
          {near ? (
            <BugSlayer
              onLeaderboard={(t) => {
                setTop(t)
                setState('ready')
              }}
            />
          ) : (
            <div className="h-[480px] rounded-2xl border border-sumi/10 bg-paper-raised sm:h-[540px]" />
          )}
          <Leaderboard top={top} state={state} />
        </div>
      </div>
    </section>
  )
}
