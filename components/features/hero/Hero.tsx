/**
 * Hero — the prologue of the walkthrough.
 *
 * Left: who, what, and proof in four real numbers (every one traceable to the
 * resume). Right: a layered sumi-e "diorama" — sun, samurai, seal and focus
 * tags sit at different depths and the whole stage tilts with the pointer, so
 * the scene reads as 3D without loading any WebGL on the first screen.
 *
 * The previous version carried a fake typing-code card and vague stats
 * ("60+ Technologies"); both are gone in favour of facts.
 */

'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDown, Download, Mail } from 'lucide-react'
import { SITE_CONFIG } from '@/lib/constants'
import { SwordSlash } from '@/components/ui/SwordSlash'
import { HeroChat } from './HeroChat'
import { openResumes } from '@/components/walkthrough/ResumePicker'
import type { Project, SkillCategory, TimelineItem } from '@/lib/types'
import { useMagnetic } from '@/lib/hooks/useMagnetic'
import { scrollToId } from '@/lib/scroll'

const FOCUS = ['LLMs & RAG', 'Reinforcement Learning', 'Computer Vision', 'AI Agents'] as const

const HIGHLIGHTS = [
  { value: '3', label: 'Internships', detail: 'Accenture · ONGC · Tenet', href: '#timeline' },
  { value: '1', label: 'Published patent', detail: 'App. 202611004448 A', href: '#timeline' },
  { value: '7', label: 'Shipped projects', detail: 'LLM · RL · CV · agents', href: '#projects' },
  { value: '8M+', label: 'Records vectorized', detail: 'Semantic search at ONGC', href: '#timeline' },
] as const

const scrollTo = (hash: string) => scrollToId(hash)

/** Name rises letter by letter; timed in CSS to land as the intro doors open. */
function NameReveal({ text }: { text: string }) {
  let i = 0
  return (
    <span aria-label={text} className="inline-block">
      {text.split(' ').map((word, w, all) => (
        <span
          key={w}
          aria-hidden="true"
          className={`mr-[0.22em] inline-block overflow-hidden pb-[0.1em] align-bottom ${
            w === all.length - 1 ? 'text-vermillion' : ''
          }`}
        >
          {[...word].map((ch) => {
            const n = i++
            return (
              <span key={n} className="hero-letter inline-block" style={{ '--i': n } as React.CSSProperties}>
                {ch}
              </span>
            )
          })}
        </span>
      ))}
    </span>
  )
}

/** Wraps a CTA so it leans magnetically toward the cursor. */
function Magnetic({ children }: { children: React.ReactNode }) {
  const ref = useMagnetic<HTMLSpanElement>(0.3)
  return (
    <span ref={ref} className="inline-block">
      {children}
    </span>
  )
}

export function Hero({
  projects,
  timeline,
  skills,
}: {
  projects: Project[]
  timeline: TimelineItem[]
  skills: SkillCategory[]
}) {
  const [focus, setFocus] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setFocus((i) => (i + 1) % FOCUS.length), 2600)
    return () => clearInterval(id)
  }, [])

  return (
    <section id="prologue" className="relative flex min-h-[calc(100vh-4rem)] items-center overflow-hidden">
      <SwordSlash delay={350} />

      <div className="container relative z-10 py-12 sm:py-16">
        <div className="grid items-center gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
          {/* Left — the facts */}
          <div className="text-center lg:text-left">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-vermillion/25 bg-vermillion/5 px-3 py-1 font-mono text-xs text-vermillion">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-vermillion" />
              Open to AI / ML engineering roles
            </p>

            <h1 className="text-4xl font-bold leading-[1.05] tracking-tight text-sumi sm:text-5xl lg:text-6xl xl:text-7xl">
              <NameReveal text={SITE_CONFIG.name} />
            </h1>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 text-xl font-semibold text-sumi sm:text-2xl lg:justify-start">
              <span>AI / ML Engineer</span>
              <span className="text-muted">·</span>
              <span className="inline-block h-[1.35em] overflow-hidden align-bottom leading-[1.35em] text-vermillion">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={FOCUS[focus]}
                    initial={{ y: '100%', opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: '-100%', opacity: 0 }}
                    transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
                    className="block whitespace-nowrap"
                  >
                    {FOCUS[focus]}
                  </motion.span>
                </AnimatePresence>
              </span>
            </div>

            <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg lg:mx-0">
              I build LLM retrieval, reinforcement learning and computer vision systems in Python,
              from vectorizing 8M+ records for semantic search at ONGC to a patented idea-ranking
              engine. Final-year B.Tech, AI &amp; ML, at Manipal University Jaipur.
            </p>

            <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
              <Magnetic>
                {/* Opens the role picker (falls back to the general PDF if no role has one). */}
                <button
                  type="button"
                  onClick={openResumes}
                  className="press-ink inline-flex items-center gap-2 rounded-lg bg-sumi px-5 py-3 text-sm font-semibold text-paper shadow-sm transition-colors hover:bg-vermillion"
                >
                  <Download className="h-4 w-4" />
                  Download resume
                </button>
              </Magnetic>
              <Magnetic>
                <button
                  type="button"
                  onClick={() => scrollTo('#projects')}
                  className="press-ink inline-flex items-center gap-2 rounded-lg border border-sumi/20 bg-paper-raised px-5 py-3 text-sm font-semibold text-sumi transition-colors hover:border-vermillion hover:text-vermillion"
                >
                  Begin the walkthrough
                  <ArrowDown className="h-4 w-4 animate-bounce" />
                </button>
              </Magnetic>
              <button
                type="button"
                onClick={() => scrollTo('#contact')}
                className="press-ink inline-flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-muted-foreground transition-colors hover:text-vermillion"
              >
                <Mail className="h-4 w-4" />
                Contact
              </button>
            </div>

            {/* Proof, not adjectives */}
            <dl className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {HIGHLIGHTS.map((h) => (
                <button
                  key={h.label}
                  type="button"
                  onClick={() => scrollTo(h.href)}
                  className="group rounded-xl border border-sumi/10 bg-paper-raised/80 p-3 text-left transition-all hover:-translate-y-0.5 hover:border-vermillion/40 hover:shadow-md"
                >
                  <dt className="sr-only">{h.label}</dt>
                  <dd>
                    <span className="block text-2xl font-bold text-sumi group-hover:text-vermillion">{h.value}</span>
                    <span className="block text-xs font-semibold text-sumi">{h.label}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted">{h.detail}</span>
                  </dd>
                </button>
              ))}
            </dl>
          </div>

          {/* Right — the samurai stage that turns into a résumé assistant */}
          <HeroChat projects={projects} timeline={timeline} skills={skills} />
        </div>
      </div>
    </section>
  )
}
