/**
 * Dojo leaderboard API (public).
 *
 *   GET  /api/dojo              → { top, today }: all-time and today's top 10
 *   POST /api/dojo  {action:"start"}                       → { ticket }
 *   POST /api/dojo  {action:"submit", ticket, score, level,
 *                    name, role?}         → { rank, todayRank, top, today }
 *
 * Role is stored for the site owner only and is never returned by this
 * endpoint. See lib/dojo.ts for the moderation and anti-cheat rules.
 */

import { NextResponse } from 'next/server'
import {
  checkName,
  checkRole,
  hashIp,
  insertScore,
  issueTicket,
  MAX_RUN_MS,
  maxPlausibleScore,
  MIN_RUN_MS,
  rankOf,
  readTicket,
  startOfTodayUtc,
  recentSubmissions,
  topScores,
} from '@/lib/dojo'
import { isDatabaseConfigured } from '@/lib/db/client'

export const dynamic = 'force-dynamic'
// Always read the database live — never the 5-minute cache in lib/db/client.ts.
export const fetchCache = 'force-no-store'

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

function clientIp(req: Request) {
  return (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown'
}

export async function GET() {
  if (!isDatabaseConfigured()) return json({ top: [], today: [], enabled: false })
  try {
    const [top, today] = await Promise.all([topScores(10), topScores(10, startOfTodayUtc())])
    return json({ top, today, enabled: true })
  } catch (error) {
    console.error('[dojo] leaderboard read failed:', error)
    return json({ top: [], today: [], enabled: false })
  }
}

export async function POST(req: Request) {
  if (!isDatabaseConfigured() || !process.env.AUTH_SECRET) return json({ error: 'Leaderboard is offline.' }, 503)

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Bad request.' }, 400)
  }

  if (body.action === 'start') return json({ ticket: issueTicket() })
  if (body.action !== 'submit') return json({ error: 'Bad request.' }, 400)

  // --- ticket + plausibility
  const ticket = readTicket(body.ticket)
  if (!ticket) return json({ error: 'This run could not be verified. Play again to submit.' }, 400)
  const elapsed = Date.now() - ticket.start
  if (elapsed < MIN_RUN_MS) return json({ error: 'That run was too short to count — play a little longer.' }, 400)
  if (elapsed > MAX_RUN_MS) return json({ error: 'This run expired. Play again to submit.' }, 400)

  const score = Number(body.score)
  const level = Number(body.level)
  if (!Number.isInteger(score) || score < 1 || score > 100_000) return json({ error: 'Invalid score.' }, 400)
  if (!Number.isInteger(level) || level < 1 || level > 999) return json({ error: 'Invalid level.' }, 400)
  if (score > maxPlausibleScore(elapsed / 1000)) return json({ error: 'That score is not possible in that time.' }, 400)

  // --- moderation
  const name = checkName(body.name)
  if (!name.ok) return json({ error: name.reason, field: 'name' }, 422)
  const role = checkRole(body.role)
  if (!role.ok) return json({ error: role.reason, field: 'role' }, 422)

  // --- rate limit
  const ipHash = hashIp(clientIp(req))
  if ((await recentSubmissions(ipHash, 60 * 60 * 1000)) >= 8) {
    return json({ error: 'Too many submissions — try again in an hour.' }, 429)
  }

  try {
    await insertScore({
      name: name.name,
      score,
      level,
      role: role.role,
      // Visitors connect via the 'Connect on LinkedIn' button instead.
      linkedin: null,
      nonce: ticket.nonce,
      ipHash,
    })
  } catch (error) {
    // Unique nonce violation = this run was already submitted.
    // Drizzle wraps the driver error, so check the cause chain too.
    const e = error as { message?: string; cause?: { message?: string; code?: string } }
    const msg = `${e?.message ?? ''} ${e?.cause?.message ?? ''} ${e?.cause?.code ?? ''}`
    if (/unique|duplicate|23505/i.test(msg)) return json({ error: 'This run was already submitted.' }, 409)
    console.error('[dojo] insert failed:', error)
    return json({ error: 'Could not save the score.' }, 500)
  }

  const since = startOfTodayUtc()
  const [rank, todayRank, top, today] = await Promise.all([rankOf(score), rankOf(score, since), topScores(10), topScores(10, since)])
  return json({ rank, todayRank, top, today })
}
