/**
 * DojoTeaser — chapter 06 on the home page. The game itself lives on /dojo;
 * this is the gate to it: today's top three, the visitor's own best and blade,
 * and two ways in through the portal ("Enter the Dojo", "Play now").
 *
 * Light by design: no game chunk here, and the leaderboard is only fetched
 * once the chapter nears the viewport.
 */

'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Crown, Play } from 'lucide-react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import type { PublicScore } from '@/lib/dojo'
import { enterPortal, originOf } from '@/lib/portal'
import { BLADE_EVENT, BLADES, bladeById, readBest, readGameBlade, type Blade } from '@/lib/blades'

export function DojoTeaser() {
  const ref = useRef<HTMLElement>(null)
  const [today, setToday] = useState<PublicScore[] | null>(null)
  const [me, setMe] = useState<{ best: number; blade: Blade } | null>(null)

  useEffect(() => {
    const sync = () => setMe({ best: readBest(), blade: bladeById(readGameBlade()) ?? BLADES[0] })
    const t = window.setTimeout(sync, 0)
    window.addEventListener(BLADE_EVENT, sync)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener(BLADE_EVENT, sync)
    }
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    let cancelled = false
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        fetch('/api/dojo')
          .then((r) => r.json())
          .then((d) => !cancelled && setToday((d.today ?? []).slice(0, 3)))
          .catch(() => !cancelled && setToday([]))
      },
      { rootMargin: '600px 0px' }
    )
    io.observe(el)
    return () => {
      cancelled = true
      io.disconnect()
    }
  }, [])

  const unlocked = me ? BLADES.filter((b) => me.best >= b.at).length : 1

  return (
    <section ref={ref} id="dojo" className="section-padding">
      <div className="container max-w-6xl">
        <SectionHeader
          chapter="06 · Dojo"
          terminalPath="~/dojo"
          title="The Dojo"
          description="An endless bug hunt that never stops speeding up. It has its own room — step through."
        />

        <div className="dojo-gate group relative overflow-hidden rounded-3xl border border-sumi/10 bg-sumi text-paper">
          {/* The door: a huge kanji that the portal grows out of. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-6 -top-10 select-none font-serif text-[15rem] font-bold leading-none text-vermillion/25 transition-transform duration-700 group-hover:scale-110 sm:text-[20rem]"
          >
            道場
          </span>

          <div className="relative grid gap-8 p-6 sm:p-10 md:grid-cols-[1.3fr_1fr] md:items-end">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-paper/60">Bug Slayer · endless</p>
              <h3 className="mt-2 text-3xl font-black sm:text-4xl">Cut bugs. Never the PROD DB.</h3>
              <p className="mt-3 max-w-md text-sm text-paper/75">
                Full-screen, faster every second. Unlock five blades — and wear your favourite as your cursor across
                this whole site.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={(e) => enterPortal('/dojo/bug-slayer', originOf(e))}
                  className="press-ink inline-flex items-center gap-2 rounded-lg bg-vermillion px-6 py-3 text-sm font-bold text-paper shadow-lg transition-colors hover:bg-paper hover:text-sumi"
                >
                  <Play className="h-4 w-4" /> Play now
                </button>
                <button
                  type="button"
                  onClick={(e) => enterPortal('/dojo', originOf(e))}
                  className="inline-flex items-center gap-2 rounded-lg border border-paper/25 px-5 py-3 text-sm font-semibold text-paper hover:border-paper"
                >
                  Enter the Dojo <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {me && (
                <p className="mt-5 flex flex-wrap items-center gap-2 text-xs text-paper/70">
                  <span
                    className="h-3 w-3 rounded-full ring-2 ring-paper/30"
                    style={{ background: `rgb(${me.blade.color.join(',')})` }}
                  />
                  {me.best > 0 ? (
                    <>
                      Your best <strong className="text-paper">{me.best}</strong> · {me.blade.name} blade · {unlocked}/
                      {BLADES.length} unlocked
                    </>
                  ) : (
                    <>No runs yet — the Ink blade is waiting.</>
                  )}
                </p>
              )}
            </div>

            <div className="rounded-2xl bg-paper/[0.06] p-4 backdrop-blur-sm">
              <p className="mb-2 flex items-center gap-2 text-sm font-bold">
                <Crown className="h-4 w-4 text-vermillion" /> Today&apos;s top three
              </p>
              {today === null ? (
                <p className="py-4 text-sm text-paper/60">Loading…</p>
              ) : today.length === 0 ? (
                <p className="py-4 text-sm text-paper/60">Nobody has played today — take #1.</p>
              ) : (
                <ol className="space-y-1.5">
                  {today.map((s) => (
                    <li key={`${s.rank}-${s.name}`} className="flex items-center gap-2 text-sm">
                      <span className="w-5 font-mono text-xs text-paper/50">#{s.rank}</span>
                      <span className="min-w-0 flex-1 truncate font-semibold">{s.name}</span>
                      <span className="font-mono font-bold">{s.score}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
