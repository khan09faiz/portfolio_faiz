/**
 * AskResume — chapter 06. A visitor asks a question in plain English; a BM25
 * retrieval engine running in their own browser (lib/retrieval.ts) finds the
 * answer in this portfolio's real content and shows its work: sources, scores
 * and timing. No API, no model, nothing leaves the page.
 *
 * It doubles as a demonstration of the skill it describes — retrieval is the
 * "R" in RAG, which is most of what the projects above are about.
 */

'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, Cpu, CornerDownLeft, Sparkles } from 'lucide-react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { SITE_CONFIG } from '@/lib/constants'
import { Bm25Index, buildCorpus, extractAnswer, type Hit } from '@/lib/retrieval'
import { scrollToId } from '@/lib/scroll'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'
import type { Project, SkillCategory, TimelineItem } from '@/lib/types'

const SUGGESTIONS = [
  'What did you do at ONGC?',
  'Have you fine-tuned an LLM?',
  'Tell me about the patent',
  'Any reinforcement learning?',
  'What is your CGPA?',
  'How can I contact you?',
]

interface Turn {
  id: number
  q: string
  answer: string | null
  hits: Hit[]
  ms: number
}

/** Search plus wall-clock timing, kept outside the component (event-time only). */
function timedSearch(index: Bm25Index, text: string) {
  const t0 = performance.now()
  const hits = index.search(text, 5)
  return { hits, ms: performance.now() - t0 }
}

/** Types the answer out; instant under reduced motion. */
function Typed({ text, onDone }: { text: string; onDone?: () => void }) {
  const reduced = useReducedMotion()
  const [n, setN] = useState(reduced ? text.length : 0)
  useEffect(() => {
    if (reduced) return
    const id = window.setInterval(() => {
      setN((v) => {
        const next = Math.min(text.length, v + Math.max(2, Math.round(text.length / 90)))
        if (next >= text.length) {
          window.clearInterval(id)
          onDone?.()
        }
        return next
      })
    }, 16)
    return () => window.clearInterval(id)
  }, [text, reduced, onDone])
  return (
    <span>
      {text.slice(0, n)}
      {n < text.length && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-vermillion align-middle" />}
    </span>
  )
}

export function AskResume({
  projects,
  timeline,
  skills,
}: {
  projects: Project[]
  timeline: TimelineItem[]
  skills: SkillCategory[]
}) {
  const index = useMemo(
    () =>
      new Bm25Index(
        buildCorpus(projects, timeline, skills, {
          name: SITE_CONFIG.name,
          email: SITE_CONFIG.contact.email,
          linkedin: 'linkedin.com/in/khan09faiz',
          github: 'github.com/khan09faiz',
          location: SITE_CONFIG.person.location,
        })
      ),
    [projects, timeline, skills]
  )

  const [turns, setTurns] = useState<Turn[]>([])
  const [q, setQ] = useState('')
  const log = useRef<HTMLDivElement>(null)
  const counter = useRef(0)

  const ask = (question: string) => {
    const text = question.trim()
    if (!text) return
    const { hits, ms } = timedSearch(index, text)
    const strong = hits[0] && hits[0].score >= 1.2
    const answer = strong ? extractAnswer(hits[0].chunk, text) : null
    setTurns((prev) => [...prev.slice(-5), { id: ++counter.current, q: text, answer, hits, ms }])
    setQ('')
  }

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' })
  }, [turns])

  const last = turns[turns.length - 1]
  const maxScore = last?.hits[0]?.score ?? 1

  return (
    <section id="ask" className="section-padding">
      <div className="container max-w-6xl">
        <SectionHeader
          chapter="06 · Ask"
          terminalPath="~/ask"
          title="Ask My Résumé"
          description="Ask anything about my work. A search engine running in your browser finds the answer in this page's content — and shows its working."
        />

        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          {/* Conversation */}
          <div className="flex min-h-[28rem] flex-col overflow-hidden rounded-2xl border border-sumi/10 bg-paper-raised shadow-[0_24px_48px_-30px_rgb(var(--sumi)/0.35)]">
            <div className="flex items-center gap-2 border-b border-sumi/10 px-4 py-3">
              <span className="hanko-seal h-6 w-6 font-mono text-[9px] font-black">FK</span>
              <p className="text-sm font-semibold text-sumi">Faiz&apos;s résumé</p>
              <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-sumi/5 px-2 py-0.5 font-mono text-[10px] text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-green-600" />
                local · {index.size} chunks indexed
              </span>
            </div>

            <div ref={log} data-lenis-prevent className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5" aria-live="polite">
              {turns.length === 0 && (
                <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                  <Sparkles className="mb-3 h-6 w-6 text-vermillion" />
                  <p className="max-w-sm text-sm text-muted-foreground">
                    Try one of these, or type your own. Recruiters: ask the questions you&apos;d ask in a screen.
                  </p>
                </div>
              )}

              <AnimatePresence initial={false}>
                {turns.map((t) => (
                  <motion.div
                    key={t.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="space-y-2"
                  >
                    <div className="flex justify-end">
                      <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-sumi px-4 py-2 text-sm text-paper">{t.q}</p>
                    </div>
                    <div className="max-w-[92%] rounded-2xl rounded-bl-sm border border-sumi/10 bg-paper px-4 py-3">
                      {t.answer ? (
                        <>
                          <p className="text-sm leading-relaxed text-sumi">
                            <Typed text={t.answer} />
                          </p>
                          <div className="mt-3 flex flex-wrap items-center gap-1.5">
                            {t.hits.slice(0, 3).map((h) => (
                              <button
                                key={h.chunk.id}
                                type="button"
                                onClick={() => {
                                  scrollToId(h.chunk.anchor)
                                  if (h.chunk.id.startsWith('p-'))
                                    window.setTimeout(
                                      () => window.dispatchEvent(new CustomEvent('open-project', { detail: h.chunk.id.slice(2) })),
                                      900
                                    )
                                }}
                                className="group inline-flex max-w-full items-center gap-1 rounded-md border border-sumi/10 bg-paper-raised px-2 py-1 text-left text-[11px] text-sumi/80 transition-colors hover:border-vermillion hover:text-vermillion"
                              >
                                <span className="font-mono text-[9px] uppercase tracking-wider text-vermillion">{h.chunk.kind}</span>
                                <span className="truncate">{h.chunk.title}</span>
                                <ArrowUpRight className="h-3 w-3 flex-none opacity-50 group-hover:opacity-100" />
                              </button>
                            ))}
                          </div>
                          <p className="mt-2 font-mono text-[10px] text-muted">
                            retrieved {t.hits.length} of {index.size} chunks in {t.ms < 1 ? t.ms.toFixed(2) : t.ms.toFixed(1)} ms
                          </p>
                        </>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          I couldn&apos;t find that in my portfolio — it only knows my projects, experience, skills and
                          certifications. Try asking about one of those.
                        </p>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            <div className="border-t border-sumi/10 p-3">
              <div className="no-scrollbar mb-2 flex gap-1.5 overflow-x-auto pb-1" data-lenis-prevent>
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => ask(s)}
                    className="flex-none rounded-full border border-sumi/10 bg-paper px-3 py-1 text-xs text-sumi/80 transition-colors hover:border-vermillion hover:text-vermillion"
                  >
                    {s}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  ask(q)
                }}
                className="flex items-center gap-2"
              >
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Ask about a project, a role, a skill…"
                  aria-label="Ask a question about Faiz"
                  className="h-11 flex-1 rounded-xl border border-sumi/15 bg-paper px-4 text-sm text-sumi placeholder:text-muted focus:border-vermillion"
                  style={{ outline: 'none' }}
                />
                <button
                  type="submit"
                  className="press-ink inline-flex h-11 items-center gap-1.5 rounded-xl bg-sumi px-4 text-sm font-semibold text-paper transition-colors hover:bg-vermillion"
                >
                  Ask
                  <CornerDownLeft className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>

          {/* Under the hood */}
          <aside className="rounded-2xl border border-sumi/10 bg-sumi p-5 text-paper">
            <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.25em] text-vermillion">
              <Cpu className="h-3.5 w-3.5" />
              Under the hood
            </p>
            <ol className="mt-4 space-y-2 text-sm text-paper/80">
              {[
                ['Tokenise', 'lower-case, stem, drop stop-words'],
                ['Expand', '"job" → intern, experience…'],
                ['Score', 'Okapi BM25 over every chunk'],
                ['Answer', 'best sentences of the top hit'],
              ].map(([a, b], i) => (
                <li key={a} className="flex gap-3">
                  <span className="font-mono text-xs text-vermillion">{String(i + 1).padStart(2, '0')}</span>
                  <span>
                    <span className="font-semibold text-paper">{a}</span> — {b}
                  </span>
                </li>
              ))}
            </ol>

            <div className="mt-6 border-t border-paper/10 pt-4">
              <p className="font-mono text-[11px] text-paper/60">
                {last ? `BM25 scores for “${last.q.slice(0, 32)}${last.q.length > 32 ? '…' : ''}”` : 'Scores appear here when you ask.'}
              </p>
              <ul className="mt-3 space-y-2.5">
                {(last?.hits ?? []).map((h, i) => (
                  <li key={h.chunk.id + last!.id}>
                    <div className="flex justify-between gap-2 text-[11px]">
                      <span className="truncate text-paper/85">{h.chunk.title}</span>
                      <span className="font-mono text-paper/60">{h.score.toFixed(2)}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper/10">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(h.score / maxScore) * 100}%` }}
                        transition={{ duration: 0.6, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                        className={`h-full rounded-full ${i === 0 ? 'bg-vermillion' : 'bg-paper/40'}`}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <p className="mt-6 text-[11px] leading-relaxed text-paper/50">
              Runs entirely in your browser. No API calls, no model, nothing you type leaves this page.
            </p>
          </aside>
        </div>
      </div>
    </section>
  )
}
