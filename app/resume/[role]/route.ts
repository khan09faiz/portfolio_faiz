/**
 * GET /resume/<role> — the newest resume tailored for one kind of role
 * (ai-ml, software, data-science, consulting, founders-office, …).
 *
 * Hidden roles and roles with no upload fall back to the general /resume, so
 * an old shared link never dead-ends.
 */

import { NextResponse } from 'next/server'
import { getLatestResume, getRole } from '@/lib/resume'
import { pdfResponse } from '@/lib/resume-response'

export const dynamic = 'force-dynamic'
// Always read the database live — never the 5-minute cache in lib/db/client.ts.
export const fetchCache = 'force-no-store'

export async function GET(request: Request, { params }: { params: Promise<{ role: string }> }) {
  const { role: slug } = await params
  const fallback = () => {
    const to = new URL('/resume', request.url)
    if (new URL(request.url).searchParams.has('download')) to.searchParams.set('download', '1')
    return NextResponse.redirect(to, 307)
  }

  if (!/^[a-z0-9-]{1,40}$/.test(slug)) return fallback()

  const role = await getRole(slug).catch(() => null)
  if (!role || !role.published) return fallback()

  const resume = await getLatestResume(slug)
  if (!resume) return fallback()

  return pdfResponse(resume.data, request, role.label)
}
