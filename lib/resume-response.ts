/**
 * Shared PDF response for /resume and /resume/<role>.
 *
 * `inline` lets the role picker display the PDF in an <iframe>; `?download=1`
 * switches to `attachment` so the browser saves it. The filename is always
 * built server-side from fixed parts — never from the uploaded filename.
 */

import 'server-only'
import { NextResponse } from 'next/server'

export function pdfResponse(data: Buffer, request: Request, suffix?: string) {
  const download = new URL(request.url).searchParams.has('download')
  const name = `Mohammad_Faiz_Khan_Resume${suffix ? `_${suffix.replace(/[^A-Za-z0-9]+/g, '_')}` : ''}.pdf`
  return new NextResponse(new Uint8Array(data), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Length': String(data.length),
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${name}"`,
      // Short CDN cache; uploads also revalidate these paths.
      'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
