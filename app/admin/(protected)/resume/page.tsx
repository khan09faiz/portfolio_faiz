/**
 * Admin: replace the resume visitors download.
 *
 * Lives inside the (protected) route group, so the layout has already
 * confirmed a session before this renders. The actions re-check
 * independently — see ./actions.ts.
 */

import { FileText, History, RotateCcw, Upload, Download } from 'lucide-react'
import { getContentSource } from '@/lib/content'
import { listResumeVersions, RESUME_MAX_BYTES, RESUME_VERSIONS_KEPT } from '@/lib/resume'
import { resetResumeAction, restoreResumeAction, uploadResumeAction } from './actions'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Resume' }

const MESSAGES: Record<string, { tone: 'ok' | 'err'; text: string }> = {
  uploaded: { tone: 'ok', text: 'New resume is live. Visitors now download this version.' },
  restored: { tone: 'ok', text: 'That version is live again.' },
  reset: { tone: 'ok', text: 'Uploads cleared — the site is back to the bundled resume.' },
  empty: { tone: 'err', text: 'No file was selected.' },
  'too-large': { tone: 'err', text: `File is over ${RESUME_MAX_BYTES / 1024 / 1024} MB.` },
  'not-pdf': { tone: 'err', text: 'That file is not a PDF.' },
  error: { tone: 'err', text: 'Something went wrong saving that. Nothing was changed.' },
}

function formatSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export default async function AdminResume({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const { status } = await searchParams
  const message = status ? MESSAGES[status] : undefined
  const hasDatabase = getContentSource() === 'database'
  const versions = hasDatabase ? await listResumeVersions() : []
  const current = versions[0]

  return (
    <div className="max-w-3xl">
      <h1 className="mb-1 text-2xl font-bold">Resume</h1>
      <p className="mb-6 text-sm text-muted">
        The PDF behind the <strong>Download Resume</strong> button on your portfolio. Only you can
        change it.
      </p>

      {message && (
        <p
          role="status"
          className={`mb-6 rounded-lg border px-4 py-3 text-sm ${
            message.tone === 'ok'
              ? 'border-accent/40 bg-card'
              : 'border-crimson/30 bg-crimson/[0.06] text-crimson'
          }`}
        >
          {message.text}
        </p>
      )}

      {/* What visitors get right now */}
      <div className="mb-6 flex items-center gap-4 rounded-xl border border-accent/40 bg-card p-5">
        <FileText className="h-8 w-8 shrink-0 text-crimson" />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">Currently live</p>
          {current ? (
            <p className="truncate font-medium">
              {current.filename}{' '}
              <span className="font-normal text-muted">
                · {formatSize(current.sizeBytes)} · uploaded{' '}
                {current.uploadedAt.toISOString().slice(0, 10)}
              </span>
            </p>
          ) : (
            <p className="font-medium">
              Bundled resume <span className="font-normal text-muted">(public/resume.pdf)</span>
            </p>
          )}
        </div>
        <a
          href="/resume"
          target="_blank"
          className="press-ink flex shrink-0 items-center gap-1.5 rounded-md border border-accent/40 px-3 py-1.5 text-sm text-muted hover:border-crimson/40 hover:text-crimson"
        >
          <Download className="h-4 w-4" /> Preview
        </a>
      </div>

      {!hasDatabase ? (
        <p className="rounded-lg border border-crimson/30 bg-crimson/[0.06] px-4 py-3 text-sm text-muted">
          Uploading needs a database — no <code className="font-mono text-xs">DATABASE_URL</code> is
          configured here. The site keeps serving the bundled resume until it is.
        </p>
      ) : (
        <>
          {/* Upload */}
          <form
            action={uploadResumeAction}
            className="mb-8 rounded-xl border border-accent/40 bg-card p-5"
          >
            <label htmlFor="resume-file" className="mb-3 block font-semibold">
              Upload a new version
            </label>
            <input
              id="resume-file"
              name="file"
              type="file"
              accept="application/pdf,.pdf"
              required
              className="mb-4 block w-full text-sm file:mr-4 file:rounded-md file:border-0 file:bg-sumi/10 file:px-3 file:py-2 file:text-sm file:text-sumi"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted">
                PDF only, up to {RESUME_MAX_BYTES / 1024 / 1024} MB. Goes live immediately. The last{' '}
                {RESUME_VERSIONS_KEPT} versions are kept so you can roll back.
              </p>
              <button
                type="submit"
                className="press-ink flex items-center gap-2 rounded-lg bg-crimson px-4 py-2 text-sm font-medium text-paper hover:bg-crimson/90"
              >
                <Upload className="h-4 w-4" /> Upload &amp; publish
              </button>
            </div>
          </form>

          {/* History */}
          {versions.length > 0 && (
            <div className="rounded-xl border border-accent/40 bg-card">
              <div className="flex items-center gap-2 border-b border-accent/40 px-5 py-3 text-sm font-semibold">
                <History className="h-4 w-4 text-muted" /> Version history
              </div>
              <ul className="divide-y divide-accent/25">
                {versions.map((v, i) => (
                  <li key={v.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate">{v.filename}</p>
                      <p className="text-xs text-muted">
                        {v.uploadedAt.toISOString().replace('T', ' ').slice(0, 16)} UTC ·{' '}
                        {formatSize(v.sizeBytes)} · @{v.uploadedBy}
                      </p>
                    </div>
                    {i === 0 ? (
                      <span className="rounded-full bg-crimson/12 px-2 py-0.5 text-xs text-crimson">
                        live
                      </span>
                    ) : (
                      <form action={restoreResumeAction}>
                        <input type="hidden" name="id" value={v.id} />
                        <button
                          type="submit"
                          className="press-ink flex items-center gap-1 rounded-md border border-accent/40 px-2.5 py-1 text-xs text-muted hover:border-crimson/40 hover:text-crimson"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Restore
                        </button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
              <form action={resetResumeAction} className="border-t border-accent/40 px-5 py-3">
                <button type="submit" className="text-xs text-muted underline hover:text-crimson">
                  Clear all uploads and go back to the bundled resume
                </button>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  )
}
