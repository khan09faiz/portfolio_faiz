/**
 * Small, plain building blocks for the admin forms and lists. No animation —
 * the admin is for getting edits done quickly.
 */

import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Trash2 } from 'lucide-react'
import { ConfirmButton } from './ConfirmButton'
import { deleteAction, moveAction, togglePublishedAction } from '../content-actions'
import type { Kind } from '@/lib/admin/content'

export const inputCls =
  'w-full rounded-lg border border-sumi/15 bg-paper px-3 py-2 text-sm text-sumi placeholder:text-muted focus:border-crimson focus:outline-none'

export const btnPrimary =
  'press-ink inline-flex items-center gap-2 rounded-lg bg-sumi px-4 py-2 text-sm font-semibold text-paper hover:bg-crimson'
export const btnGhost =
  'press-ink inline-flex items-center gap-1.5 rounded-lg border border-sumi/15 px-3 py-2 text-sm text-sumi hover:border-crimson hover:text-crimson'

export function Field({
  label,
  hint,
  children,
  wide,
}: {
  label: string
  hint?: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <label className={`block ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="mb-1 block text-sm font-semibold text-sumi">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  )
}

export function Check({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm text-sumi">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-4 w-4 accent-[rgb(var(--vermillion))]" />
      {label}
    </label>
  )
}

/** Success / error banner driven by ?saved= / ?deleted= / ?error=. */
export function Notice({ saved, deleted, error }: { saved?: string; deleted?: string; error?: string }) {
  if (error)
    return (
      <p role="alert" className="mb-5 rounded-lg border border-crimson/30 bg-crimson/[0.06] px-4 py-3 text-sm text-crimson">
        {error}
      </p>
    )
  if (saved || deleted)
    return (
      <p role="status" className="mb-5 rounded-lg border border-green-700/25 bg-green-700/[0.06] px-4 py-3 text-sm text-green-800">
        {saved ? `Saved “${saved}”. The live site updates within a few seconds.` : 'Deleted.'}
      </p>
    )
  return null
}

export function PageHead({
  title,
  description,
  count,
  action,
}: {
  title: string
  description: string
  count?: number
  action?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-bold">{title}</h1>
          {count !== undefined && <span className="font-mono text-sm text-muted">{count}</span>}
        </div>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
      {action}
    </div>
  )
}

/** Up / down / show-hide / edit / delete for one list row. */
export function RowActions({
  kind,
  id,
  name,
  published,
  first,
  last,
  reorder = true,
}: {
  kind: Kind
  id: string
  name: string
  published: boolean
  first: boolean
  last: boolean
  /** Off where the site orders by date anyway (timeline). */
  reorder?: boolean
}) {
  const icon = 'grid h-8 w-8 place-items-center rounded-md border border-sumi/10 text-muted hover:border-crimson hover:text-crimson disabled:opacity-30'
  return (
    <div className="flex items-center justify-end gap-1">
      {reorder && (
      <>
      <form action={moveAction}>
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="direction" value="up" />
        <button type="submit" disabled={first} title="Move up" className={icon}>
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>
      <form action={moveAction}>
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="direction" value="down" />
        <button type="submit" disabled={last} title="Move down" className={icon}>
          <ArrowDown className="h-4 w-4" />
        </button>
      </form>
      </>
      )}
      <form action={togglePublishedAction}>
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="published" value={published ? 'false' : 'true'} />
        <button type="submit" title={published ? 'Hide from the site' : 'Show on the site'} className={icon}>
          {published ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
        </button>
      </form>
      <Link href={`/admin/${kind}/${encodeURIComponent(id)}`} title="Edit" className={icon}>
        <Pencil className="h-4 w-4" />
      </Link>
      <form action={deleteAction}>
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="id" value={id} />
        <ConfirmButton message={`Delete “${name}” permanently? This cannot be undone.`} title="Delete" className={icon}>
          <Trash2 className="h-4 w-4" />
        </ConfirmButton>
      </form>
    </div>
  )
}

export function Status({ published }: { published: boolean }) {
  return published ? (
    <span className="inline-block rounded-full bg-green-700/10 px-2 py-0.5 text-xs text-green-800">live</span>
  ) : (
    <span className="inline-block rounded-full bg-sumi/10 px-2 py-0.5 text-xs text-muted">hidden</span>
  )
}

export function NoDatabase() {
  return (
    <p className="rounded-lg border border-crimson/30 bg-crimson/[0.06] px-4 py-3 text-sm text-muted">
      Editing needs the database — no <code className="font-mono text-xs">DATABASE_URL</code> is configured here.
    </p>
  )
}
