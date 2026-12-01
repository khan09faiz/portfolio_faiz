/**
 * DojoHub — /dojo. The arcade's entrance hall: opened by the ShrineIntro, set
 * under the SakuraScene, with one card per game from lib/games.ts. Live games
 * open through the portal; sealed ones show what is coming.
 */

'use client'

import { ArrowLeft, ChevronDown, Lock, Play, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { GAMES, gameHref } from '@/lib/games'
import { enterPortal, originOf } from '@/lib/portal'
import { scrollToId } from '@/lib/scroll'
import { BLADE_EVENT, BLADES, bladeById, readBest, readGameBlade, type Blade } from '@/lib/blades'
import { ShrineIntro } from './ShrineIntro'
import { SakuraScene } from './SakuraScene'

export function DojoHub() {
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

  return (
    <>
      <ShrineIntro />
      <SakuraScene />
      <section id="dojo" className="dojo-dimension relative z-10 min-h-screen pb-20 pt-24">
        <div className="container max-w-6xl">
          <button
            type="button"
            onClick={(e) => scrollToId('/#dojo', e)}
            className="mb-8 inline-flex items-center gap-1.5 rounded-full bg-paper/80 px-3 py-1.5 text-sm font-semibold text-muted-foreground backdrop-blur hover:text-vermillion"
          >
            <ArrowLeft className="h-4 w-4" /> Back to the path
          </button>

          {/* The opening view is the scene itself — samurai, tree, sun — with
              the title on the left; the trials wait one scroll below. */}
          <div className="flex min-h-[calc(100svh-12rem)] max-w-2xl flex-col justify-center">
            <p className="font-mono text-[11px] uppercase tracking-[0.4em] text-vermillion">道場 · The Dojo</p>
            <h1 className="mt-3 text-5xl font-black leading-[0.95] text-sumi sm:text-7xl">
              Choose your
              <br />
              trial.
            </h1>
            <p className="mt-4 max-w-md text-base text-sumi/75">
              Small games, built by hand. Win blades, wear them as your cursor, and put your name on the board.
            </p>
            {me && me.best > 0 && (
              <p className="mt-4 inline-flex w-fit items-center gap-2 rounded-full bg-paper/85 px-3 py-1.5 text-xs text-sumi backdrop-blur">
                <span className="h-3 w-3 rounded-full" style={{ background: `rgb(${me.blade.color.join(',')})` }} />
                Best <strong>{me.best}</strong> · {me.blade.name} blade
              </p>
            )}
            <button
              type="button"
              onClick={() => scrollToId('trials')}
              className="mt-8 inline-flex w-fit items-center gap-2 font-mono text-[11px] uppercase tracking-[0.3em] text-sumi/70 hover:text-vermillion"
            >
              <ChevronDown className="h-4 w-4 animate-bounce" /> Choose a trial
            </button>
          </div>

          <div id="trials" className="mt-12 grid scroll-mt-24 gap-5 md:grid-cols-3">
            {GAMES.map((g, i) => {
              const live = g.status === 'live'
              const accent = `rgb(${g.accent.join(',')})`
              return (
                <button
                  key={g.slug}
                  type="button"
                  disabled={!live}
                  onClick={(e) => enterPortal(gameHref(g.slug), { ...originOf(e), kanji: g.kanji, label: g.title })}
                  className="group relative flex min-h-[300px] flex-col overflow-hidden rounded-3xl border border-sumi/10 bg-paper p-6 text-left shadow-sm transition-all duration-500 enabled:hover:-translate-y-1.5 enabled:hover:shadow-2xl disabled:cursor-not-allowed"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-8 -right-4 select-none font-serif text-[11rem] font-black leading-none transition-transform duration-700 group-enabled:group-hover:scale-110"
                    style={{ color: accent, opacity: live ? 0.18 : 0.08 }}
                  >
                    {g.kanji}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted">Trial {String(i + 1).padStart(2, '0')}</span>
                  <span className="mt-2 text-2xl font-black text-sumi">{g.title}</span>
                  <span className="mt-2 max-w-[15rem] text-sm text-sumi/70">{g.tagline}</span>
                  <span className="mt-auto pt-8">
                    {live ? (
                      <span
                        className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold text-paper"
                        style={{ background: accent }}
                      >
                        <Play className="h-4 w-4" /> Enter
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-2 rounded-lg border border-sumi/15 px-4 py-2 text-sm font-semibold text-muted">
                        <Lock className="h-4 w-4" /> Sealed — coming soon
                      </span>
                    )}
                  </span>
                </button>
              )
            })}
          </div>

          <p className="mt-10 flex items-center gap-2 text-xs text-sumi/60">
            <Trophy className="h-3.5 w-3.5" /> Daily and all-time leaderboards live inside each trial.
          </p>
        </div>
      </section>
    </>
  )
}
