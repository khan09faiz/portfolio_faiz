/**
 * DojoArena — the /dojo page. Bug Slayer plus its public leaderboards.
 * (The home page shows DojoTeaser instead; the game lives on its own page.)
 *
 * Two boards: TODAY (resets at midnight UTC — a fresh race every day, a
 * reason to come back) and ALL-TIME. Only name, score and top speed are
 * public; the optional role is owner-only (see /api/dojo).
 *
 * `?beat=N` in the URL (from "Challenge a friend") shows a challenge banner;
 * `?play=1` (from "Play now") starts a run on arrival.
 */

'use client'

import dynamic from 'next/dynamic'
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Crown, Medal } from 'lucide-react'
import { scrollToId } from '@/lib/scroll'
import { SectionHeader } from '@/components/ui/SectionHeader'
import type { PublicScore } from '@/lib/dojo'
import type { Project } from '@/lib/types'
import type { Highlight } from './BugSlayer'
import { badgeFor } from './badges'

const BugSlayer = dynamic(() => import('./BugSlayer').then((m) => ({ default: m.BugSlayer })), {
  ssr: false,
  loading: () => <div className="h-[calc(100dvh-15rem)] min-h-[480px] rounded-2xl border border-sumi/10 bg-paper-raised" />,
})

const MEDAL = ['#B8860B', '#8A8F98', '#A0522D']
/** The stage fills most of the screen on its own page. */
const STAGE_HEIGHT = 'h-[calc(100dvh-15rem)] min-h-[480px] max-h-[820px]'

function Board({ rows, empty }: { rows: PublicScore[]; empty: string }) {
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-muted">{empty}</p>
  return (
    <ol className="space-y-1">
      {rows.map((s) => {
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
              <span className="text-[10px] font-bold" style={{ color: badge.color }} title={badge.name}>
                ★
              </span>
            )}
            <span className="font-mono text-[10px] text-muted" title="top speed">
              ×{(s.level / 10).toFixed(1)}
            </span>
            <span className="w-10 text-right font-mono font-bold text-sumi">{s.score}</span>
          </li>
        )
      })}
    </ol>
  )
}

/** One shareable fact per project, from its first impact metric. */
function toHighlights(projects: Project[]): Highlight[] {
  return projects
    .filter((p) => p.impact?.length)
    .map((p) => ({
      id: p.id,
      title: p.title.split(' — ')[0],
      fact: p.impact!.map((i) => `${i.label}: ${i.value}`).slice(0, 2).join(', '),
    }))
}

export function DojoArena({ projects }: { projects: Project[] }) {
  const [top, setTop] = useState<PublicScore[]>([])
  const [today, setToday] = useState<PublicScore[]>([])
  const [tab, setTab] = useState<'today' | 'all'>('today')
  const [state, setState] = useState<'loading' | 'ready' | 'offline'>('loading')
  const [challenge, setChallenge] = useState<number | null>(null)
  const [autoStart, setAutoStart] = useState<boolean | null>(null)
  const highlights = useMemo(() => toHighlights(projects), [projects])

  useEffect(() => {
    const t = window.setTimeout(() => {
      const q = new URLSearchParams(window.location.search)
      const beat = Number(q.get('beat'))
      if (Number.isInteger(beat) && beat > 0 && beat < 100000) setChallenge(beat)
      setAutoStart(q.get('play') === '1')
      // Drop ?play so a reload does not start another run by itself.
      if (q.has('play')) {
        q.delete('play')
        const rest = q.toString()
        window.history.replaceState(null, '', `/dojo${rest ? `?${rest}` : ''}`)
      }
    }, 0)
    return () => window.clearTimeout(t)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch('/api/dojo')
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return
        setTop(d.top ?? [])
        setToday(d.today ?? [])
        setState(d.enabled === false ? 'offline' : 'ready')
      })
      .catch(() => !cancelled && setState('offline'))
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section id="dojo" className="dojo-dimension pb-16 pt-24">
      <div className="container max-w-7xl">
        <button
          type="button"
          onClick={(e) => scrollToId('/#dojo', e)}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-vermillion"
        >
          <ArrowLeft className="h-4 w-4" /> Back to the path
        </button>
        <SectionHeader
          chapter="06 · Dojo"
          terminalPath="~/dojo"
          title="The Dojo"
          description="An endless bug hunt that never stops speeding up. Missions, unlockable blades, and a fresh leaderboard every day."
        />
        <div id="dojo-game" className="grid gap-5 lg:grid-cols-[1fr_19rem]">
          {autoStart === null ? (
            <div className={`rounded-2xl border border-sumi/10 bg-paper-raised ${STAGE_HEIGHT}`} />
          ) : (
            <BugSlayer
              highlights={highlights}
              today={today}
              challenge={challenge}
              autoStart={autoStart}
              heightClass={STAGE_HEIGHT}
              onLeaderboard={(t, d) => {
                setTop(t)
                setToday(d)
                setState('ready')
              }}
            />
          )}

          <aside className="rounded-2xl border border-sumi/10 bg-paper-raised p-4">
            <div className="mb-3 flex items-center gap-2">
              <Crown className="h-4 w-4 text-vermillion" />
              <p className="font-bold text-sumi">Leaderboard</p>
              <div role="tablist" className="ml-auto flex rounded-lg bg-sumi/5 p-0.5 text-xs font-semibold">
                {(['today', 'all'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={tab === k}
                    onClick={() => setTab(k)}
                    className={`rounded-md px-2.5 py-1 ${tab === k ? 'bg-paper-raised text-sumi shadow-sm' : 'text-muted'}`}
                  >
                    {k === 'today' ? 'Today' : 'All-time'}
                  </button>
                ))}
              </div>
            </div>
            {state === 'loading' ? (
              <p className="py-8 text-center text-sm text-muted">Loading…</p>
            ) : state === 'offline' ? (
              <p className="py-8 text-center text-sm text-muted">The leaderboard is offline right now.</p>
            ) : tab === 'today' ? (
              <Board rows={today} empty="Nobody has played today — take #1." />
            ) : (
              <Board rows={top} empty="No scores yet — be the first name on the board." />
            )}
            <p className="mt-4 border-t border-sumi/10 pt-3 text-[11px] leading-relaxed text-muted">
              Today&apos;s board resets at midnight UTC. Badges at <span style={{ color: '#A0522D' }}>★ 25</span> ·{' '}
              <span style={{ color: '#8A8F98' }}>★ 60</span> · <span style={{ color: '#B8860B' }}>★ 120</span>. Names
              are checked — keep it clean.
            </p>
          </aside>
        </div>
      </div>
    </section>
  )
}
