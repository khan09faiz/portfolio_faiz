import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Save } from 'lucide-react'
import { getContentSource } from '@/lib/content'
import { getProject } from '@/lib/admin/content'
import { saveProjectAction } from '../../content-actions'
import { btnGhost, btnPrimary, Check, Field, inputCls, NoDatabase, Notice } from '../../_components/ui'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Edit project' }

const CATEGORIES = ['AI/ML', 'Backend', 'Frontend', 'Full-Stack'] as const

export default async function EditProject({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const { id } = await params
  const { error } = await searchParams
  if (getContentSource() !== 'database') return <NoDatabase />

  const isNew = id === 'new'
  const p = isNew ? null : await getProject(decodeURIComponent(id))
  if (!isNew && !p) notFound()

  return (
    <div className="max-w-3xl">
      <Link href="/admin/projects" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-crimson">
        <ArrowLeft className="h-4 w-4" /> All projects
      </Link>
      <h1 className="mb-6 text-2xl font-bold">{isNew ? 'Add a project' : `Edit · ${p!.title}`}</h1>
      <Notice error={error} />

      <form action={saveProjectAction} className="space-y-6 rounded-xl border border-sumi/10 bg-card p-5 sm:p-6">
        <input type="hidden" name="originalId" value={p?.id ?? ''} />

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Title" wide>
            <input name="title" required defaultValue={p?.title} className={inputCls} placeholder="e.g. Hybrid-Search RAG Backend" />
          </Field>
          <Field label="Short description" hint="One or two sentences — shown on the project card." wide>
            <textarea name="description" required rows={2} defaultValue={p?.description} className={inputCls} />
          </Field>
          <Field label="Full story" hint="Shown when someone opens the project. Optional." wide>
            <textarea name="longDescription" rows={5} defaultValue={p?.longDescription ?? ''} className={inputCls} />
          </Field>
          <Field label="Category">
            <select name="category" defaultValue={p?.category ?? 'AI/ML'} className={inputCls}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Month" hint="When it was built or finished.">
            <input name="date" type="month" required defaultValue={p?.date.slice(0, 7)} className={inputCls} />
          </Field>
          <Field label="Technologies" hint="Comma-separated, e.g. Python, FastAPI, PostgreSQL" wide>
            <input name="technologies" required defaultValue={p?.technologies.join(', ')} className={inputCls} />
          </Field>
          <Field label="GitHub link" hint="Optional">
            <input name="github" type="url" defaultValue={p?.links?.github ?? ''} className={inputCls} placeholder="https://github.com/…" />
          </Field>
          <Field label="Live link" hint="Optional">
            <input name="live" type="url" defaultValue={p?.links?.live ?? ''} className={inputCls} placeholder="https://…" />
          </Field>
          <Field label="Key features" hint="One per line." wide>
            <textarea name="keyFeatures" rows={5} defaultValue={(p?.keyFeatures ?? []).join('\n')} className={inputCls} />
          </Field>
          <Field label="Results / impact" hint='One per line as "Label: Value", e.g. "Exact match: 95.0%". Up to 3 look best.' wide>
            <textarea
              name="impact"
              rows={3}
              defaultValue={(p?.impact ?? []).map((i) => `${i.label}: ${i.value}`).join('\n')}
              className={inputCls}
            />
          </Field>
        </div>

        <div className="flex flex-wrap gap-6 border-t border-sumi/10 pt-5">
          <Check name="featured" label="Featured (shown first, with a star)" defaultChecked={p?.featured ?? false} />
          <Check name="published" label="Show on the site" defaultChecked={p?.published ?? true} />
        </div>

        <div className="flex gap-3">
          <button type="submit" className={btnPrimary}>
            <Save className="h-4 w-4" /> {isNew ? 'Add project' : 'Save changes'}
          </button>
          <Link href="/admin/projects" className={btnGhost}>
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
