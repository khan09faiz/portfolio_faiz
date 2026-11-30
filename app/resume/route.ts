/**
 * GET /resume — the file behind the public "Download Resume" button.
 *
 * Serves the newest uploaded version from the database. If there is none —
 * no DATABASE_URL, nothing uploaded yet, or the database is unreachable — it
 * redirects to the bundled public/resume.pdf, so the button never breaks.
 *
 * Read-only and public. Changing the resume is only possible through the
 * admin server actions, which require the owner's GitHub sign-in.
 */

import { NextResponse } from 'next/server'
import { getLatestResume } from '@/lib/resume'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const resume = await getLatestResume()

  if (!resume) {
    return NextResponse.redirect(new URL('/resume.pdf', request.url), 307)
  }

  return new NextResponse(new Uint8Array(resume.data), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Length': String(resume.data.length),
      // Fixed filename — never derived from the uploaded name.
      'Content-Disposition': 'inline; filename="Mohammad_Faiz_Khan_Resume.pdf"',
      // Short CDN cache; uploads also call revalidatePath('/resume').
      'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
