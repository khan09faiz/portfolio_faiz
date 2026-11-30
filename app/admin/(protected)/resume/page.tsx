/**
 * Admin: resumes, one per role.
 *
 * Visitors click "Download resume" and pick a role (AI / ML, Software, Data
 * Science, Consulting, Founder's Office, …); each role shows its own newest
 * upload. A role is only offered to visitors when it is shown AND has a file.
 * The "General" resume is the fallback behind /resume.
 *
 * Lives inside the (protected) route group, so the layout has already
 * confirmed a session; the actions re-check independently (./actions.ts).
 */

import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  FileText,
  History,
  Plus,
  RotateCcw,
  Settings2,
  Trash2,
  Upload,
} from 'lucide-react'
import { getContentSource } from '@/lib/content'
import {
  GENERAL_ROLE,
  listAllResumeVersions,
  listRoles,
  RESUME_MAX_BYTES,
  RESUME_VERSIONS_KEPT,
  type ResumeVersion,
} from '@/lib/resume'
import { ConfirmButton } from '../_components/ConfirmButton'
import { btnGhost, btnPrimary, inputCls, PageHead } from '../_components/ui'
import {
  clearRoleResumesAction,
  createRoleAction,
  deleteRoleAction,
  moveRoleAction,
  restoreResumeAction,
  toggleRoleAction,
  updateRoleAction,
  uploadResumeAction,
} from './actions'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Resumes' }

const MESSAGES: Record<string, { tone: 'ok' | 'err'; text: string }> = {
  uploaded: { tone: 'ok', text: 'Uploaded — this resume is live now.' },
  restored: { tone: 'ok', text: 'That version is live again.' },
  cleared: { tone: 'ok', text: 'Uploads removed for that role.' },
  'role-added': { tone: 'ok', text: 'Role added. Upload a PDF to it and it appears on the site.' },
  'role-saved': { tone: 'ok', text: 'Role updated.' },
  'role-deleted': { tone: 'ok', text: 'Role and its uploads deleted.' },
  'role-exists': { tone: 'err', text: 'A role with that name already exists.' },
  'role-invalid': { tone: 'err', text: 'Please give the role a name.' },
  empty: { tone: 'err', text: 'No file was selected.' },
  'too-large': { tone: 'err', text: `File is over ${RESUME_MAX_BYTES / 1024 / 1024} MB.` },
  'not-pdf': { tone: 'err', text: 'That file is not a PDF.' },
  error: { tone: 'err', text: 'Something went wrong saving that. Nothing was changed.' },
}

const size = (b: number) => (b < 1024 * 1024 ? `${Math.round(b / 1024)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`)
const when = (d: Date) => d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC'

const smallBtn =
  'grid h-8 w-8 place-items-center rounded-md border border-sumi/10 text-muted hover:border-crimson hover:text-crimson disabled:opacity-30'

function Hidden({ role }: { role: string }) {
  return <input type="hidden" name="role" value={role} />
}

function RoleCard({
  slug,
  label,
  blurb,
  published,
  versions,
  isGeneral,
  first,
  last,
}: {
  slug: string
  label: string
  blurb: string
  published: boolean
  versions: ResumeVersion[]
  isGeneral: boolean
  first: boolean
  last: boolean
}) {
  const current = versions[0]
  const url = isGeneral ? '/resume' : `/resume/${slug}`
  const visible = isGeneral || (published && Boolean(current))

  return (
    <section id={`role-${slug}`} className="scroll-mt-24 rounded-xl border border-sumi/10 bg-card">
      {/* Header */}
      <div className="flex flex-wrap items-start gap-3 border-b border-sumi/10 px-5 py-4">
        <FileText className={`mt-0.5 h-5 w-5 flex-none ${current ? 'text-crimson' : 'text-muted'}`} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-bold">{label}</h2>
            {visible ? (
              <span className="rounded-full bg-green-700/10 px-2 py-0.5 text-xs text-green-800">on the site</span>
            ) : !published ? (
              <span className="rounded-full bg-sumi/10 px-2 py-0.5 text-xs text-muted">hidden</span>
            ) : (
              <span className="rounded-full bg-yellow-500/15 px-2 py-0.5 text-xs text-yellow-800">needs a PDF</span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted">
            {isGeneral ? 'Fallback resume — used when a visitor does not pick a role.' : blurb || 'No description yet.'}
          </p>
        </div>

        {!isGeneral && (
          <div className="flex items-center gap-1">
            <form action={moveRoleAction}>
              <Hidden role={slug} />
              <input type="hidden" name="direction" value="up" />
              <button type="submit" disabled={first} title="Move up" className={smallBtn}>
                <ArrowUp className="h-4 w-4" />
              </button>
            </form>
            <form action={moveRoleAction}>
              <Hidden role={slug} />
              <input type="hidden" name="direction" value="down" />
              <button type="submit" disabled={last} title="Move down" className={smallBtn}>
                <ArrowDown className="h-4 w-4" />
              </button>
            </form>
            <form action={toggleRoleAction}>
              <Hidden role={slug} />
              <input type="hidden" name="published" value={published ? 'false' : 'true'} />
              <button type="submit" title={published ? 'Hide this role' : 'Show this role'} className={smallBtn}>
                {published ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              </button>
            </form>
          </div>
        )}
      </div>

      <div className="space-y-4 px-5 py-4">
        {/* Current file */}
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {current ? (
            <p className="min-w-0 flex-1 truncate">
              <span className="font-medium">{current.filename}</span>
              <span className="text-muted"> · {size(current.sizeBytes)} · {when(current.uploadedAt)}</span>
            </p>
          ) : (
            <p className="flex-1 text-muted">
              {isGeneral ? 'Using the bundled public/resume.pdf.' : 'No PDF yet — visitors will not see this role.'}
            </p>
          )}
          {(current || isGeneral) && (
            <>
              <a href={url} target="_blank" rel="noreferrer" className={btnGhost}>
                Preview
              </a>
              <a href={`${url}?download=1`} className={btnGhost}>
                Download
              </a>
            </>
          )}
        </div>

        {/* Upload */}
        <form action={uploadResumeAction} className="flex flex-wrap items-center gap-3 rounded-lg bg-paper-sunk/60 p-3">
          <Hidden role={slug} />
          <input
            name="file"
            type="file"
            accept="application/pdf,.pdf"
            required
            aria-label={`Upload a PDF for ${label}`}
            className="min-w-0 flex-1 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-sumi/10 file:px-3 file:py-1.5 file:text-sm file:text-sumi"
          />
          <button type="submit" className={btnPrimary}>
            <Upload className="h-4 w-4" /> {current ? 'Replace' : 'Upload'}
          </button>
        </form>

        {/* History */}
        {versions.length > 1 && (
          <details className="group rounded-lg border border-sumi/10">
            <summary className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm text-muted hover:text-sumi">
              <History className="h-4 w-4" /> Earlier versions ({versions.length - 1})
            </summary>
            <ul className="divide-y divide-sumi/10 border-t border-sumi/10">
              {versions.slice(1).map((v) => (
                <li key={v.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{v.filename}</p>
                    <p className="text-xs text-muted">
                      {when(v.uploadedAt)} · {size(v.sizeBytes)} · @{v.uploadedBy}
                    </p>
                  </div>
                  <form action={restoreResumeAction}>
                    <Hidden role={slug} />
                    <input type="hidden" name="id" value={v.id} />
                    <button type="submit" className={btnGhost}>
                      <RotateCcw className="h-3.5 w-3.5" /> Restore
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          </details>
        )}

        {/* Role settings */}
        {(!isGeneral || current) && (
          <details className="rounded-lg border border-sumi/10">
            <summary className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm text-muted hover:text-sumi">
              <Settings2 className="h-4 w-4" /> {isGeneral ? 'More' : 'Rename, describe or delete'}
            </summary>
            <div className="space-y-4 border-t border-sumi/10 p-3">
              {!isGeneral && (
                <form action={updateRoleAction} className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
                  <Hidden role={slug} />
                  <label className="block text-xs font-semibold text-sumi">
                    Name
                    <input name="label" required defaultValue={label} className={`${inputCls} mt-1`} />
                  </label>
                  <label className="block text-xs font-semibold text-sumi">
                    One-line description (shown to visitors)
                    <input name="blurb" defaultValue={blurb} maxLength={120} className={`${inputCls} mt-1`} />
                  </label>
                  <button type="submit" className={btnPrimary}>
                    Save
                  </button>
                </form>
              )}
              <div className="flex flex-wrap gap-3">
                {current && (
                  <form action={clearRoleResumesAction}>
                    <Hidden role={slug} />
                    <ConfirmButton
                      message={`Remove every uploaded version for “${label}”? This cannot be undone.`}
                      className={btnGhost}
                    >
                      <Trash2 className="h-4 w-4" /> Remove all uploads
                    </ConfirmButton>
                  </form>
                )}
                {!isGeneral && (
                  <form action={deleteRoleAction}>
                    <Hidden role={slug} />
                    <ConfirmButton
                      message={`Delete the role “${label}” and all of its uploads? This cannot be undone.`}
                      className={`${btnGhost} text-crimson`}
                    >
                      <Trash2 className="h-4 w-4" /> Delete role
                    </ConfirmButton>
                  </form>
                )}
              </div>
            </div>
          </details>
        )}
      </div>
    </section>
  )
}

export default async function AdminResume({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams
  const message = status ? MESSAGES[status] : undefined

  if (getContentSource() !== 'database') {
    return (
      <p className="rounded-lg border border-crimson/30 bg-crimson/[0.06] px-4 py-3 text-sm text-muted">
        Resumes need the database — no <code className="font-mono text-xs">DATABASE_URL</code> is configured here.
      </p>
    )
  }

  const [roles, versions] = await Promise.all([listRoles(), listAllResumeVersions()])
  const liveCount = roles.filter((r) => r.published && versions[r.slug]?.length).length

  return (
    <div className="max-w-4xl">
      <PageHead
        title="Resumes"
        description={`One resume per kind of role. Visitors click “Download resume”, pick a role and see that PDF. ${liveCount} of ${roles.length} roles are on the site. PDF only, up to ${RESUME_MAX_BYTES / 1024 / 1024} MB; the last ${RESUME_VERSIONS_KEPT} versions of each are kept.`}
      />

      {message && (
        <p
          role="status"
          className={`mb-5 rounded-lg border px-4 py-3 text-sm ${
            message.tone === 'ok'
              ? 'border-green-700/25 bg-green-700/[0.06] text-green-800'
              : 'border-crimson/30 bg-crimson/[0.06] text-crimson'
          }`}
        >
          {message.text}
        </p>
      )}

      <div className="space-y-4">
        {roles.map((r, i) => (
          <RoleCard
            key={r.slug}
            slug={r.slug}
            label={r.label}
            blurb={r.blurb}
            published={r.published}
            versions={versions[r.slug] ?? []}
            isGeneral={false}
            first={i === 0}
            last={i === roles.length - 1}
          />
        ))}

        {/* Add a role */}
        <form action={createRoleAction} className="rounded-xl border border-dashed border-sumi/25 p-5">
          <p className="mb-3 flex items-center gap-2 font-semibold">
            <Plus className="h-4 w-4" /> Add a role
          </p>
          <div className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
            <label className="block text-xs font-semibold text-sumi">
              Name
              <input name="label" required placeholder="e.g. Product Analyst" className={`${inputCls} mt-1`} />
            </label>
            <label className="block text-xs font-semibold text-sumi">
              One-line description
              <input name="blurb" maxLength={120} placeholder="What this version emphasises" className={`${inputCls} mt-1`} />
            </label>
            <button type="submit" className={btnPrimary}>
              Add role
            </button>
          </div>
        </form>

        <h2 className="pt-4 text-sm font-bold uppercase tracking-wide text-muted">Fallback</h2>
        <RoleCard
          slug={GENERAL_ROLE}
          label="General resume"
          blurb=""
          published
          versions={versions[GENERAL_ROLE] ?? []}
          isGeneral
          first
          last
        />
      </div>
    </div>
  )
}
