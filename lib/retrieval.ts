/**
 * A tiny retrieval engine — BM25 over the portfolio's own content.
 *
 * Runs entirely in the visitor's browser: no API, no model, no cost. It is the
 * "R" of RAG, done properly: tokenise, light stemming, stop-word removal, a
 * small query-expansion table, Okapi BM25 scoring, then extractive answering
 * (the best-matching sentences of the top chunk).
 *
 * Pure and dependency-free so it can be unit-tested and run anywhere.
 */

import type { Project, SkillCategory, TimelineItem } from './types'

export interface Chunk {
  id: string
  title: string
  kind: 'Project' | 'Experience' | 'Education' | 'Patent' | 'Certification' | 'Skills' | 'About'
  text: string
  /** Where clicking the source should take the visitor. */
  anchor: string
}

export interface Hit {
  chunk: Chunk
  score: number
}

const STOP = new Set(
  'a an and are as at be by did do does for from had has have he her his how i in is it its me my of on or so tell that the their them they this to was we were what when where which who why will with you your about can could would should any some there into also just than then out up'.split(
    ' '
  )
)

/** Query expansion: what a visitor types → words the content actually uses. */
const EXPAND: Record<string, string[]> = {
  job: ['intern', 'experience', 'role'],
  work: ['intern', 'experience', 'role'],
  worked: ['intern', 'experience'],
  experience: ['intern'],
  internship: ['intern'],
  company: ['intern', 'organization'],
  study: ['university', 'tech', 'cgpa'],
  studied: ['university', 'tech'],
  college: ['university', 'tech', 'cgpa'],
  education: ['university', 'cgpa', 'degree'],
  degree: ['tech', 'university'],
  gpa: ['cgpa'],
  grade: ['cgpa'],
  contact: ['email', 'linkedin'],
  hire: ['open', 'role', 'email'],
  email: ['email'],
  reach: ['email', 'linkedin'],
  patent: ['patent', 'inventor'],
  invent: ['patent', 'inventor'],
  rl: ['reinforcement', 'ppo'],
  reinforcement: ['ppo'],
  llm: ['llms', 'rag', 'langchain', 'ollama'],
  ai: ['llms', 'machine', 'learning'],
  ml: ['machine', 'learning'],
  cv: ['computer', 'vision', 'yolo'],
  vision: ['yolo', 'opencv'],
  rag: ['retrieval', 'pgvector', 'faiss'],
  search: ['retrieval', 'faiss', 'pgvector'],
  finetune: ['lora', 'fine'],
  trading: ['stock', 'ppo', 'sharpe'],
  stock: ['trading', 'sharpe'],
  agent: ['agents'],
  database: ['postgresql', 'sql'],
  sql: ['postgresql', 'redshift'],
  hobby: ['football', 'captain'],
  sport: ['football'],
  hackathon: ['hackx', 'acm'],
  leadership: ['captain', 'director'],
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** "2025-06" → "Jun 2025" (parsed from the string — no Date/timezone shifts). */
function month(ym: string) {
  const [y, m] = ym.split('-')
  const name = MONTHS[Number(m) - 1]
  return name ? `${name} ${y}` : ym
}

const KIND_WEIGHT: Partial<Record<Chunk['kind'], number>> = {
  Project: 1.15,
  Experience: 1.1,
  Certification: 0.85,
  Skills: 0.55,
}

/** Sentence split that survives "8.0", "No. 2026…" and "e.g. x": only break on
    terminal punctuation followed by whitespace and a capital letter. */
function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/** Very light stemmer — enough to merge "projects/project", "ranking/rank". */
function stem(w: string) {
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3)
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2)
  if (w.length > 4 && w.endsWith('es')) return w.slice(0, -2)
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1)
  return w
}

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9+#.]+/g) ?? [])
    .map((t) => t.replace(/^\.+|\.+$/g, ''))
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map(stem)
}

function expandQuery(q: string): string[] {
  const base = (q.toLowerCase().match(/[a-z0-9+#.]+/g) ?? []).filter((t) => !STOP.has(t))
  const out = new Set<string>()
  for (const t of base) {
    out.add(stem(t))
    for (const e of EXPAND[t] ?? EXPAND[stem(t)] ?? []) out.add(stem(e))
  }
  return [...out]
}

export function buildCorpus(
  projects: Project[],
  timeline: TimelineItem[],
  skills: SkillCategory[],
  about: { name: string; email: string; linkedin: string; github: string; location: string }
): Chunk[] {
  const chunks: Chunk[] = []

  for (const p of projects) {
    chunks.push({
      id: `p-${p.id}`,
      kind: 'Project',
      title: p.title,
      anchor: 'projects',
      text: [
        // The title is indexed (twice) via chunk.title; the text opens with
        // substance so the extractive answer never starts with a bare name.
        p.description,
        p.longDescription ?? '',
        p.keyFeatures?.length ? `Key features: ${p.keyFeatures.join('; ')}.` : '',
        p.impact?.length ? `Results: ${p.impact.map((i) => `${i.label} ${i.value}`).join(', ')}.` : '',
        `Built with ${p.technologies.join(', ')}.`,
      ].join(' '),
    })
  }

  for (const t of timeline) {
    const kind: Chunk['kind'] =
      t.icon === 'patent' ? 'Patent' : t.type === 'work' ? 'Experience' : t.type === 'education' ? 'Education' : 'Certification'
    const when = t.endDate ? `${month(t.startDate)} – ${month(t.endDate)}` : month(t.startDate)
    const lead =
      kind === 'Experience'
        ? `${t.title} at ${t.organization}, ${t.location}, ${when}.`
        : kind === 'Certification'
          ? `Certification: ${t.title} from ${t.organization} (${month(t.startDate)}).`
          : `${t.title}, ${t.organization}, ${when}.`
    chunks.push({
      id: `t-${t.id}`,
      kind,
      title: kind === 'Experience' ? `${t.title} · ${t.organization.split(' (')[0]}` : t.title,
      anchor: 'timeline',
      text: [lead, ...(t.description ?? []).map((d) => (d.endsWith('.') ? d : `${d}.`)), t.technologies?.length ? `Tools: ${t.technologies.join(', ')}.` : ''].join(' '),
    })
  }

  for (const s of skills) {
    chunks.push({
      id: `s-${s.category}`,
      kind: 'Skills',
      title: `Skills · ${s.category}`,
      anchor: 'skills',
      text: `${s.category} skills: ${s.skills.join(', ')}.`,
    })
  }

  chunks.push({
    id: 'about',
    kind: 'About',
    title: `About ${about.name.split(' ')[1] ?? about.name}`,
    anchor: 'contact',
    text: `${about.name} is an AI / ML engineer based in ${about.location}, open to AI engineer, ML engineer and Generative AI roles, on-site, hybrid or remote. Contact by email at ${about.email}, on LinkedIn at ${about.linkedin}, or see code on GitHub at ${about.github}. Outside work: football team captain, travel and stock markets.`,
  })

  return chunks
}

export class Bm25Index {
  chunks: Chunk[]
  private docs: string[][]
  private df = new Map<string, number>()
  private avgdl: number
  private k1: number
  private b: number

  // Plain fields rather than parameter properties: keeps this file runnable
  // under Node's type-stripping (scripts/tests) as well as in the bundle.
  constructor(chunks: Chunk[], k1 = 1.4, b = 0.72) {
    this.chunks = chunks
    this.k1 = k1
    this.b = b
    // Titles count twice — a match in the title is a strong signal.
    this.docs = chunks.map((c) => [...tokenize(c.title), ...tokenize(c.title), ...tokenize(c.text)])
    for (const d of this.docs) for (const t of new Set(d)) this.df.set(t, (this.df.get(t) ?? 0) + 1)
    this.avgdl = this.docs.reduce((s, d) => s + d.length, 0) / Math.max(1, this.docs.length)
  }

  get size() {
    return this.chunks.length
  }

  search(query: string, k = 3): Hit[] {
    const terms = expandQuery(query)
    const N = this.docs.length
    const scored = this.docs.map((doc, i) => {
      let score = 0
      for (const term of terms) {
        const n = this.df.get(term)
        if (!n) continue
        let tf = 0
        for (const t of doc) if (t === term) tf++
        if (!tf) continue
        const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5))
        score += idf * ((tf * (this.k1 + 1)) / (tf + this.k1 * (1 - this.b + (this.b * doc.length) / this.avgdl)))
      }
      // Evidence beats inventory: a project or role that used a skill is a
      // better answer than the bare skills list that names it.
      return { chunk: this.chunks[i], score: score * (KIND_WEIGHT[this.chunks[i].kind] ?? 1) }
    })
    return scored
      .filter((h) => h.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, k)
  }
}

/** Extractive answer: the 1–2 sentences of a chunk that best match the query. */
export function extractAnswer(chunk: Chunk, query: string, maxSentences = 2): string {
  const terms = new Set(expandQuery(query))
  const all = sentences(chunk.text)
  const ranked = all
    .map((s, i) => {
      const raw = tokenize(s).filter((t) => terms.has(t)).length
      // Tool inventories match many terms but say little; prefer prose.
      const listy = /^(Built with|Tools:|Key features:|Results:)/.test(s)
      return { s, i, score: listy ? raw * 0.4 : raw }
    })
    .sort((a, b) => b.score - a.score || a.i - b.i)

  const best = ranked[0]
  if (!best) return chunk.text
  const picked = [best]
  if (maxSentences > 1 && all.length > 1) {
    // If the best match is only the header line ("X at Y, dates."), follow it
    // with the first sentence of substance rather than another header-ish one.
    const second =
      best.i === 0
        ? { s: all[1], i: 1 }
        : ranked.find((r) => r.i !== best.i && r.score > 0) ?? null
    if (second) picked.push({ ...second, score: 0 })
  }
  return picked
    .sort((a, b) => a.i - b.i)
    .map((r) => r.s)
    .join(' ')
}
