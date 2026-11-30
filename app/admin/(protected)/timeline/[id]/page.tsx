import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Save } from 'lucide-react'
import { getContentSource } from '@/lib/content'
import { getTimelineItem } from '@/lib/admin/content'
import { saveTimelineAction } from '../../content-actions'
import { btnGhost, btnPrimary, Check, Field, inputCls, NoDatabase, Notice } from '../../_components/ui'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Edit entry' }

export default async function EditTimeline({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string; type?: string }>
}) {
  const { id } = await params
  const { error, type } = await searchParams
  if (getContentSource() !== 'database') return <NoDatabase />

  const isNew = id === 'new'
  const t = isNew ? null : await getTimelineItem(decodeURIComponent(id))
  if (!isNew && !t) notFound()

  return (
    <div className="max-w-3xl">
      <Link href="/admin/timeline" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-crimson">
        <ArrowLeft className="h-4 w-4" /> Experience & education
      </Link>
      <h1 className="mb-6 text-2xl font-bold">{isNew ? 'Add an entry' : `Edit · ${t!.title}`}</h1>
      <Notice error={error} />

      <form action={saveTimelineAction} className="space-y-6 rounded-xl border border-sumi/10 bg-card p-5 sm:p-6">
        <input type="hidden" name="originalId" value={t?.id ?? ''} />

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Kind">
            <select name="type" defaultValue={t?.type ?? type ?? 'work'} className={inputCls}>
              <option value="work">Experience (job / internship)</option>
              <option value="education">Education</option>
              <option value="achievement">Certification / patent / award</option>
            </select>
          </Field>
          <Field label="Badge" hint="Only for certifications and patents.">
            <select name="icon" defaultValue={t?.icon ?? ''} className={inputCls}>
              <option value="">None</option>
              <option value="certificate">Certificate</option>
              <option value="patent">Patent (highlighted in red)</option>
            </select>
          </Field>
          <Field label="Title / role" wide>
            <input name="title" required defaultValue={t?.title} className={inputCls} placeholder="e.g. Software Engineer Intern" />
          </Field>
          <Field label="Organisation" hint="Company, university or issuer.">
            <input name="organization" required defaultValue={t?.organization} className={inputCls} />
          </Field>
          <Field label="Location" hint='e.g. "Delhi, India" or "Online"'>
            <input name="location" defaultValue={t?.location ?? ''} className={inputCls} />
          </Field>
          <Field label="Start month">
            <input name="startDate" type="month" required defaultValue={t?.startDate} className={inputCls} />
          </Field>
          <Field label="End month" hint="Leave empty for certifications, or tick “current”.">
            <input name="endDate" type="month" defaultValue={t?.endDate ?? ''} className={inputCls} />
          </Field>
          <div className="sm:col-span-2">
            <Check name="current" label="I'm currently here (shows “Present”)" defaultChecked={!isNew && t?.type !== 'achievement' && !t?.endDate} />
          </div>
          <Field label="What you did" hint="One bullet per line. Lead with the result." wide>
            <textarea name="description" rows={6} defaultValue={(t?.description ?? []).join('\n')} className={inputCls} />
          </Field>
          <Field label="Tools / skills" hint="Comma-separated. These also feed the skill constellation's threads." wide>
            <input name="technologies" defaultValue={(t?.technologies ?? []).join(', ')} className={inputCls} />
          </Field>
        </div>

        <div className="border-t border-sumi/10 pt-5">
          <Check name="published" label="Show on the site" defaultChecked={t?.published ?? true} />
        </div>

        <div className="flex gap-3">
          <button type="submit" className={btnPrimary}>
            <Save className="h-4 w-4" /> {isNew ? 'Add entry' : 'Save changes'}
          </button>
          <Link href="/admin/timeline" className={btnGhost}>
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
