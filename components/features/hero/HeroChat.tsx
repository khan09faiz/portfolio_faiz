/**
 * HeroChat — the samurai stage that becomes a résumé assistant.
 *
 * Idle: the layered 3D sumi-e diorama (sun, mountains, samurai, seal, tags)
 * tilting with the pointer, with a chat bar beneath it.
 *
 * Focus or type in the bar: the samurai spins down and dissolves into the
 * top-left corner, an ink ring bursts there and a small spark avatar stamps
 * in — the assistant. The stage becomes the conversation. Answers come from
 * lib/retrieval.ts: BM25 over this portfolio's own content, in the browser,
 * no API. Close (×) or Esc on an empty bar brings the samurai back.
 *
 * 3D NOTE: layers sit at different translateZ depths inside a preserve-3d
 * stage. Any wrapper around them must also be preserve-3d, and Framer
 * elements use the `z` motion value rather than a CSS transform string (its
 * inline transform would overwrite one).
 */

'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion'
import { ArrowUp, ArrowUpRight, X } from 'lucide-react'
import { Samurai } from '@/components/ui/sumie/SumieArt'
import { SITE_CONFIG } from '@/lib/constants'
import { Bm25Index, buildCorpus, extractAnswer, type Hit } from '@/lib/retrieval'
import { scrollToId } from '@/lib/scroll'
import { useTilt } from '@/lib/hooks/useTilt'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'
import type { Project, SkillCategory, TimelineItem } from '@/lib/types'

const SUGGESTIONS = [
  'What did you do at ONGC?',
  'Have you fine-tuned an LLM?',
  'Tell me about the patent',
  'Any reinforcement learning?',
  'How can I contact you?',
]

// Eight tapered brush strokes — an original "ink spark" mark. Keep each `d`
// on one line (AGENTS.md §5: multi-line path data breaks hydration).
const SPARK_RAYS = [0, 45, 90, 135, 180, 225, 270, 315]
const RAY_LONG = 'M10.9 12 L11.4 2.6 Q12 0.9 12.6 2.6 L13.1 12 Z'
const RAY_SHORT = 'M11 12 L11.5 5.2 Q12 3.8 12.5 5.2 L13 12 Z'

/** The assistant's avatar: a vermillion ink spark. Spins while thinking. */
export function InkSpark({ thinking = false, className = '' }: { thinking?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`${className} ${thinking ? 'animate-[spin_1.6s_linear_infinite]' : ''}`}>
      {/* Plain SVG rotate only — mixing an SVG transform with a CSS
          transform-origin on the same element mangled the rays. */}
      {SPARK_RAYS.map((deg, i) => (
        <path key={deg} d={i % 2 ? RAY_SHORT : RAY_LONG} fill="rgb(var(--vermillion))" transform={`rotate(${deg} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="2.4" fill="rgb(var(--vermillion))" />
    </svg>
  )
}

interface Turn {
  id: number
  q: string
  answer: string | null
  hits: Hit[]
  ms: number
}

/** Search plus wall-clock timing, outside the component (event-time only). */
function timedSearch(index: Bm25Index, text: string) {
  const t0 = performance.now()
  const hits = index.search(text, 3)
  return { hits, ms: performance.now() - t0 }
}

/** Types the answer out; instant under reduced motion. */
function Typed({ text, onDone }: { text: string; onDone: () => void }) {
  const reduced = useReducedMotion()
  const [n, setN] = useState(0)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })
  useEffect(() => {
    if (reduced) {
      const t = window.setTimeout(() => {
        setN(text.length)
        done.current()
      }, 0)
      return () => window.clearTimeout(t)
    }
    const step = Math.max(2, Math.round(text.length / 80))
    const id = window.setInterval(() => {
      setN((v) => {
        const next = Math.min(text.length, v + step)
        if (next >= text.length) {
          window.clearInterval(id)
          window.setTimeout(() => done.current(), 0)
        }
        return next
      })
    }, 16)
    return () => window.clearInterval(id)
  }, [text, reduced])
  return (
    <>
      {text.slice(0, n)}
      {n < text.length && <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-vermillion align-middle" />}
    </>
  )
}

export function HeroChat({
  projects,
  timeline,
  skills,
}: {
  projects: Project[]
  timeline: TimelineItem[]
  skills: SkillCategory[]
}) {
  const reduced = useReducedMotion()
  const [active, setActive] = useState(false)
  const [turns, setTurns] = useState<Turn[]>([])
  const [typing, setTyping] = useState(false)
  const [q, setQ] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const counter = useRef(0)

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

  // Tilt only while idle — a moving chat window is hard to read.
  const stage = useTilt<HTMLDivElement>({ max: active ? 0 : 10, lift: 0 })

  // Parallax as the stage itself leaves the top of the screen (idle only).
  // Relative to the stage, not the page: on phones it sits far lower, and an
  // absolute scrollY range faded it out before it was even reached.
  const wrap = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: wrap, offset: ['start 15%', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [0, -90])
  const rotate = useTransform(scrollYProgress, [0, 1], [0, -5])
  const fade = useTransform(scrollYProgress, [0.35, 1], [1, 0])

  // The command palette's "Ask my résumé" lands here.
  useEffect(() => {
    const onFocusAsk = () => {
      scrollToId('prologue')
      setActive(true)
      window.setTimeout(() => input.current?.focus(), 700)
    }
    window.addEventListener('focus-ask', onFocusAsk)
    return () => window.removeEventListener('focus-ask', onFocusAsk)
  }, [])

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' })
  }, [turns])

  const finishTyping = useCallback(() => setTyping(false), [])

  const ask = (question: string) => {
    const text = question.trim()
    if (!text || typing) return
    setActive(true)
    const { hits, ms } = timedSearch(index, text)
    const answer = hits[0] && hits[0].score >= 1.2 ? extractAnswer(hits[0].chunk, text) : null
    setTurns((prev) => [...prev.slice(-4), { id: ++counter.current, q: text, answer, hits, ms }])
    setTyping(Boolean(answer))
    setQ('')
  }

  const close = () => {
    setActive(false)
    input.current?.blur()
  }

  const T = reduced ? { duration: 0 } : undefined

  return (
    <div ref={wrap} className="mx-auto w-full max-w-[26rem]">
      <motion.div
        style={active ? { y } : { y, rotate, opacity: fade }}
        className="relative aspect-[5/4] w-full [perspective:1100px] sm:aspect-[4/5]"
      >
        <div
          ref={stage}
          className="relative h-full w-full rounded-[2rem] border border-sumi/10 bg-paper-raised/80 shadow-[0_30px_60px_-30px_rgb(var(--sumi)/0.35)] [transform-style:preserve-3d]"
        >
          {/* ---------------- Idle scene ---------------- */}
          <AnimatePresence>
            {!active && (
              <motion.div
                key="scene"
                aria-hidden="true"
                className="absolute inset-0 [transform-style:preserve-3d]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.5, delay: 0.25 } }}
                exit={{ opacity: 0, transition: { duration: 0.35 } }}
              >
                <div
                  className="pointer-events-none absolute inset-0 rounded-[2rem]"
                  style={{
                    background:
                      'radial-gradient(circle at var(--tilt-x,50%) var(--tilt-y,30%), rgb(255 255 255 / 0.22), transparent 45%)',
                    transform: 'translateZ(100px)',
                  }}
                />
                <div
                  className="absolute left-1/2 top-[12%] aspect-square h-[58%] rounded-full bg-vermillion/90"
                  style={{ transform: 'translateX(-50%) translateZ(2px)' }}
                />
                <svg viewBox="0 0 400 120" className="absolute inset-x-0 bottom-[14%] w-full text-sumi/15" style={{ transform: 'translateZ(18px)' }}>
                  <path d="M0 120 L70 50 L120 85 L190 20 L260 80 L320 45 L400 110 L400 120 Z" fill="currentColor" />
                </svg>
                <div className="hanko-seal absolute right-[9%] top-[8%] h-14 w-14 font-mono text-lg font-black" style={{ transform: 'translateZ(80px)' }}>
                  FK
                </div>
                {[
                  { text: 'RAG', cls: 'left-[7%] top-[22%]', z: 70 },
                  { text: 'PPO', cls: 'right-[6%] top-[46%]', z: 55 },
                  { text: 'YOLO', cls: 'left-[5%] bottom-[30%]', z: 90 },
                  { text: 'LoRA', cls: 'right-[12%] bottom-[16%]', z: 65 },
                ].map((tag) => (
                  <span
                    key={tag.text}
                    className={`absolute ${tag.cls} rounded-full border border-sumi/15 bg-paper-raised px-3 py-1 font-mono text-xs font-semibold text-sumi shadow-sm`}
                    style={{ transform: `translateZ(${tag.z}px)` }}
                  >
                    {tag.text}
                  </span>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* ---------------- The samurai → spark morph ---------------- */}
          <AnimatePresence>
            {!active && (
              <motion.div
                key="samurai"
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-[6%] flex h-full items-end justify-center text-sumi"
                style={{ z: 50, transformOrigin: '18% 8%' }}
                initial={{ opacity: 0, scale: 0.6, rotate: -10 }}
                animate={{ opacity: 1, scale: 1, rotate: 0, filter: 'blur(0px)', transition: { type: 'spring', stiffness: 160, damping: 18, delay: 0.15 } }}
                exit={{
                  opacity: 0,
                  scale: 0.08,
                  rotate: -200,
                  x: '-38%',
                  y: '-62%',
                  filter: 'blur(3px)',
                  transition: reduced ? { duration: 0 } : { duration: 0.6, ease: [0.65, 0, 0.35, 1] },
                }}
              >
                <Samurai className="h-[72%] max-h-[22rem] w-auto" showSun={false} roughness={2} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* ---------------- Chat ---------------- */}
          <AnimatePresence>
            {active && (
              <motion.div
                key="chat"
                className="absolute inset-0 flex flex-col overflow-hidden rounded-[2rem]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: T ?? { duration: 0.3, delay: 0.35 } }}
                exit={{ opacity: 0, transition: { duration: 0.2 } }}
              >
                <div className="flex items-center gap-3 border-b border-sumi/10 px-4 py-3">
                  {/* Ink ring that bursts where the samurai landed */}
                  <span className="relative grid h-10 w-10 place-items-center">
                    {!reduced && (
                      <motion.span
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full border-2 border-vermillion"
                        initial={{ scale: 0.4, opacity: 0.9 }}
                        animate={{ scale: 2.6, opacity: 0 }}
                        transition={{ duration: 0.7, delay: 0.45, ease: 'easeOut' }}
                      />
                    )}
                    <motion.span
                      className="grid h-10 w-10 place-items-center rounded-full bg-sumi shadow-md"
                      initial={{ scale: 0, rotate: -120 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={T ?? { type: 'spring', stiffness: 420, damping: 15, delay: 0.42 }}
                    >
                      <InkSpark thinking={typing} className="h-6 w-6" />
                    </motion.span>
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-sumi">Ask my résumé</p>
                    <p className="flex items-center gap-1.5 font-mono text-[10px] text-muted">
                      <span className="h-1.5 w-1.5 rounded-full bg-green-600" />
                      {typing ? 'thinking…' : `local · ${index.size} chunks · no API`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={close}
                    aria-label="Close chat and show the samurai"
                    className="ml-auto rounded-lg p-1.5 text-muted transition-colors hover:bg-sumi/5 hover:text-vermillion"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div ref={log} data-lenis-prevent className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
                  {turns.length === 0 ? (
                    <div className="pt-2">
                      <p className="text-sm leading-relaxed text-sumi">
                        Hi — I&apos;m an index of Faiz&apos;s work. Ask about a project, a role or a skill.
                      </p>
                      <div className="mt-4 flex flex-col items-start gap-2">
                        {SUGGESTIONS.map((s, i) => (
                          <motion.button
                            key={s}
                            type="button"
                            onClick={() => ask(s)}
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.55 + i * 0.06 }}
                            className="rounded-full border border-sumi/15 bg-paper px-3 py-1.5 text-left text-xs text-sumi/85 transition-colors hover:border-vermillion hover:text-vermillion"
                          >
                            {s}
                          </motion.button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    turns.map((t, ti) => (
                      <motion.div key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
                        <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm bg-sumi px-3.5 py-2 text-sm text-paper">{t.q}</p>
                        <div className="w-fit max-w-[94%] rounded-2xl rounded-bl-sm border border-sumi/10 bg-paper px-3.5 py-2.5">
                          {t.answer ? (
                            <>
                              <p className="text-[13px] leading-relaxed text-sumi">
                                {ti === turns.length - 1 ? <Typed text={t.answer} onDone={finishTyping} /> : t.answer}
                              </p>
                              <div className="mt-2 flex flex-wrap gap-1">
                                {t.hits.slice(0, 2).map((h) => (
                                  <button
                                    key={h.chunk.id}
                                    type="button"
                                    onClick={() => {
                                      scrollToId(h.chunk.anchor)
                                      if (h.chunk.id.startsWith('p-'))
                                        window.setTimeout(
                                          () => window.dispatchEvent(new CustomEvent('open-project', { detail: h.chunk.id.slice(2) })),
                                          1100
                                        )
                                    }}
                                    className="inline-flex max-w-full items-center gap-1 rounded-md border border-sumi/10 bg-paper-raised px-1.5 py-0.5 text-[10px] text-sumi/75 transition-colors hover:border-vermillion hover:text-vermillion"
                                  >
                                    <span className="font-mono uppercase tracking-wider text-vermillion">{h.chunk.kind}</span>
                                    <span className="truncate">{h.chunk.title}</span>
                                    <ArrowUpRight className="h-3 w-3 flex-none" />
                                  </button>
                                ))}
                              </div>
                              <p className="mt-1.5 font-mono text-[9px] text-muted">
                                BM25 · top score {t.hits[0].score.toFixed(2)} · {t.ms < 1 ? t.ms.toFixed(2) : t.ms.toFixed(1)} ms
                              </p>
                            </>
                          ) : (
                            <p className="text-[13px] leading-relaxed text-muted-foreground">
                              That&apos;s not in my portfolio — I only know Faiz&apos;s projects, roles, skills and certifications.
                            </p>
                          )}
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      {/* ---------------- The chat bar ---------------- */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          ask(q)
        }}
        className={`group relative mt-4 flex items-center gap-2 rounded-2xl border bg-paper-raised p-1.5 pl-3 shadow-[0_12px_32px_-18px_rgb(var(--sumi)/0.4)] transition-colors ${
          active ? 'border-vermillion/50' : 'border-sumi/15 hover:border-sumi/30'
        }`}
      >
        <InkSpark thinking={typing} className="h-5 w-5 flex-none" />
        <input
          ref={input}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            if (!active) setActive(true)
          }}
          onFocus={() => setActive(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !q) close()
          }}
          placeholder="Ask me anything about my work…"
          aria-label="Ask a question about Faiz's work"
          className="h-10 min-w-0 flex-1 bg-transparent text-sm text-sumi placeholder:text-muted"
          style={{ outline: 'none', boxShadow: 'none' }}
        />
        <button
          type="submit"
          aria-label="Ask"
          disabled={!q.trim() || typing}
          className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-sumi text-paper transition-all hover:bg-vermillion disabled:opacity-30"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>
      <p className="mt-2 text-center font-mono text-[10px] text-muted">
        runs in your browser · BM25 over my own résumé · nothing leaves this page
      </p>
    </div>
  )
}
