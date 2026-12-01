/**
 * GET /resume — the general resume.
 *
 * Serves the newest 'general' upload from the database. If there is none —
 * no DATABASE_URL, nothing uploaded yet, or the database is unreachable — it
 * redirects to the bundled public/resume.pdf, so the button never breaks.
 * Role-specific resumes live at /resume/<role> (see ./[role]/route.ts).
 *
 * Read-only and public. Changing a resume is only possible through the admin
 * server actions, which require the owner's GitHub sign-in.
 */

import { NextResponse } from 'next/server'
import { getLatestResume } from '@/lib/resume'
import { pdfResponse } from '@/lib/resume-response'

export const dynamic = 'force-dynamic'
// Always read the database live — never the 5-minute cache in lib/db/client.ts.
export const fetchCache = 'force-no-store'

export async function GET(request: Request) {
  const resume = await getLatestResume()
  if (!resume) return NextResponse.redirect(new URL('/resume.pdf', request.url), 307)
  return pdfResponse(resume.data, request)
}
