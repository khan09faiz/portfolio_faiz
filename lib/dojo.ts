/**
 * Dojo leaderboard — server-side rules.
 *
 * NAMES are public, so they are moderated here (never trust the client):
 *   - letters, digits, spaces and . _ - only; 2–20 characters
 *   - no links, emails or handles-with-@
 *   - English profanity via `obscenity` (handles leetspeak, spacing and
 *     repeated letters: "sh1t", "f u c k", "assss")
 *   - a Hindi/Hinglish blocklist checked against a squashed, de-leeted form
 *
 * SCORES come from the browser, so they cannot be fully trusted. Each run
 * gets a signed ticket at start (HMAC over start time + nonce). A submission
 * must carry an unused, unexpired ticket, and the score must be achievable in
 * the time since the ticket was issued. Submissions are rate-limited per
 * hashed IP. This stops casual cheating; it is not a guarantee.
 */

import 'server-only'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { and, desc, eq, gt, sql } from 'drizzle-orm'
import { englishDataset, englishRecommendedTransformers, RegExpMatcher } from 'obscenity'
import { getDb } from '@/lib/db/client'
import { dojoScores } from '@/lib/db/schema'

// ---------------------------------------------------------------- moderation

const englishMatcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers })

/**
 * Common Hindi / Hinglish abuse and slurs, in the forms people actually type.
 * Matched as substrings of a squashed name (lower-case, leet → letters, no
 * spaces/punctuation, repeated letters collapsed), so "M@dar Ch0d" is caught.
 */
const HINGLISH = [
  'madarchod', 'madarjat', 'maderchod', 'bhenchod', 'behenchod', 'bhenchot', 'benchod', 'bhosdi', 'bhosda',
  'bhosad', 'chutiy', 'chutia', 'chootiy', 'chodu', 'choda', 'chudai', 'chut', 'gaand', 'gandu', 'gand',
  'lund', 'lauda', 'loda', 'lavda', 'lawda', 'randi', 'raand', 'harami', 'haraami', 'kutti', 'kamina',
  'kamine', 'jhaat', 'jhant', 'tatti', 'chinal', 'bsdk', 'mkc', 'bkl', 'mc', 'bc', 'mf',
]
// Very short codes ("mc", "bc", "mf") only count when they are the whole name
// or a separate word — otherwise "Marc" or "Abc Corp" would be blocked.
const SHORT_CODES = new Set(['mc', 'bc', 'mf', 'bkl', 'mkc', 'bsdk'])

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', $: 's', '!': 'i' }

function squash(s: string) {
  return s
    .toLowerCase()
    .replace(/[0134578@$!]/g, (c) => LEET[c] ?? c)
    .replace(/[^a-z]/g, '')
    .replace(/(.)\1+/g, '$1')
}

export type NameCheck = { ok: true; name: string } | { ok: false; reason: string }

export function checkName(raw: unknown): NameCheck {
  const name = String(raw ?? '')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim()
  if (name.length < 2 || name.length > 20) return { ok: false, reason: 'Name must be 2–20 characters.' }
  if (!/^[A-Za-z0-9 ._-]+$/.test(name)) return { ok: false, reason: 'Use letters, numbers, spaces, dots, dashes or underscores only.' }
  if (/(https?|www\.|\.com|\.in|\.io|\.net|\.org|@)/i.test(name)) return { ok: false, reason: 'No links or emails in the name, please.' }
  const words = name.toLowerCase().split(/[ ._-]+/).filter(Boolean)
  const whole = squash(name)

  // Check the name as typed AND squashed: obscenity alone let "F u c k"
  // through, because spaced-out single letters are not joined by its
  // transformers. The squashed form ("fuck") is.
  if (englishMatcher.hasMatch(name) || englishMatcher.hasMatch(whole)) {
    return { ok: false, reason: 'Please choose a different name.' }
  }
  for (const bad of HINGLISH) {
    if (SHORT_CODES.has(bad)) {
      if (whole === bad || words.some((w) => squash(w) === bad)) return { ok: false, reason: 'Please choose a different name.' }
    } else if (whole.includes(bad)) {
      return { ok: false, reason: 'Please choose a different name.' }
    }
  }
  return { ok: true, name }
}

/** Optional free-text role, kept short and plain; moderated too. */
export function checkRole(raw: unknown): { ok: true; role: string | null } | { ok: false; reason: string } {
  const role = String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, 60)
  if (!role) return { ok: true, role: null }
  if (/[<>]/.test(role) || englishMatcher.hasMatch(role)) return { ok: false, reason: 'Please rephrase your role.' }
  return { ok: true, role }
}

/** Accepts a profile URL or a bare handle; returns a canonical URL. */
export function checkLinkedIn(raw: unknown): { ok: true; url: string | null } | { ok: false; reason: string } {
  const v = String(raw ?? '').trim()
  if (!v) return { ok: true, url: null }
  const m =
    v.match(/^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([A-Za-z0-9\-_%]{3,100})\/?(?:[?#].*)?$/i) ??
    v.match(/^@?([A-Za-z0-9\-_]{3,100})$/)
  if (!m) return { ok: false, reason: 'LinkedIn should look like linkedin.com/in/your-name' }
  return { ok: true, url: `https://www.linkedin.com/in/${m[1]}` }
}

// ---------------------------------------------------------------- tickets

function secret() {
  const s = process.env.AUTH_SECRET
  if (!s) throw new Error('AUTH_SECRET is not set')
  // Derive a purpose-specific key rather than using the auth secret directly.
  return createHmac('sha256', s).update('dojo-leaderboard-v1').digest()
}

const sign = (payload: string) => createHmac('sha256', secret()).update(payload).digest('base64url')

export function issueTicket(now = Date.now()) {
  const nonce = randomBytes(12).toString('base64url')
  const payload = `${now}.${nonce}`
  return `${payload}.${sign(payload)}`
}

export function readTicket(ticket: unknown): { start: number; nonce: string } | null {
  const parts = String(ticket ?? '').split('.')
  if (parts.length !== 3) return null
  const [start, nonce, mac] = parts
  const expected = Buffer.from(sign(`${start}.${nonce}`))
  const given = Buffer.from(mac)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  const t = Number(start)
  if (!Number.isFinite(t)) return null
  return { start: t, nonce }
}

/**
 * Generous upper bound on a legitimate score for a run of `seconds`.
 * Covers combo ×3, fever ×2, golden bugs and up to 3 mission bonuses (+10 each).
 */
export function maxPlausibleScore(seconds: number) {
  return Math.floor(seconds * 10 + 60)
}

export const MAX_RUN_MS = 30 * 60 * 1000
export const MIN_RUN_MS = 4_000

export function hashIp(ip: string) {
  return createHmac('sha256', secret()).update(`ip:${ip}`).digest('base64url').slice(0, 32)
}

// ---------------------------------------------------------------- storage

export interface PublicScore {
  rank: number
  name: string
  score: number
  level: number
  createdAt: string
}

/** Midnight UTC today — the daily board resets then. */
export function startOfTodayUtc() {
  const d = new Date()
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

/**
 * Top scores, all-time or since a moment (the daily board).
 * `level` holds the peak speed reached ×10 (e.g. 21 = ×2.1).
 */
export async function topScores(limit = 10, since?: Date): Promise<PublicScore[]> {
  const db = getDb()
  if (!db) return []
  // PUBLIC columns only — role, linkedin and ip_hash are never selected here.
  const q = db
    .select({ name: dojoScores.name, score: dojoScores.score, level: dojoScores.level, createdAt: dojoScores.createdAt })
    .from(dojoScores)
  const rows = await (since ? q.where(gt(dojoScores.createdAt, since)) : q)
    .orderBy(desc(dojoScores.score), dojoScores.createdAt)
    .limit(limit)
  return rows.map((r, i) => ({ rank: i + 1, name: r.name, score: r.score, level: r.level, createdAt: r.createdAt.toISOString() }))
}

/** 1-based rank a score would have (ties share the better rank). */
export async function rankOf(score: number, since?: Date) {
  const db = getDb()
  if (!db) return null
  const cond = since ? and(gt(dojoScores.score, score), gt(dojoScores.createdAt, since)) : gt(dojoScores.score, score)
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(dojoScores).where(cond)
  return Number(n) + 1
}

export async function recentSubmissions(ipHash: string, sinceMs: number) {
  const db = getDb()
  if (!db) return 0
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(dojoScores)
    .where(and(eq(dojoScores.ipHash, ipHash), gt(dojoScores.createdAt, new Date(Date.now() - sinceMs))))
  return Number(n)
}

export async function insertScore(row: {
  name: string
  score: number
  level: number
  role: string | null
  linkedin: string | null
  nonce: string
  ipHash: string
}) {
  const db = getDb()
  if (!db) throw new Error('No database configured')
  await db.insert(dojoScores).values(row)
}

// ---------------------------------------------------------------- admin

export async function allScoresForAdmin() {
  const db = getDb()
  if (!db) return []
  return db.select().from(dojoScores).orderBy(desc(dojoScores.score), desc(dojoScores.createdAt)).limit(500)
}

export async function deleteScore(id: number) {
  const db = getDb()
  if (!db) throw new Error('No database configured')
  await db.delete(dojoScores).where(eq(dojoScores.id, id))
}
