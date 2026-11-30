import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Save } from 'lucide-react'
import { getContentSource } from '@/lib/content'
import { getSkill } from '@/lib/admin/content'
import { saveSkillAction } from '../../content-actions'
import { btnGhost, btnPrimary, Check, Field, inputCls, NoDatabase, Notice } from '../../_components/ui'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Edit skill group' }

/** The theme's palette, so new groups match the site without guessing hex codes. */
const SWATCHES = [
  ['#BF2A22', 'Vermillion'],
  ['#A68438', 'Gold'],
  ['#274A78', 'Indigo'],
  ['#5C7A3A', 'Moss'],
  ['#6B4A72', 'Plum'],
  ['#2E2A26', 'Ink'],
] as const

export default async function EditSkill({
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
  const s = isNew ? null : await getSkill(decodeURIComponent(id))
  if (!isNew && !s) notFound()
  const color = s?.color ?? SWATCHES[0][0]

  return (
    <div className="max-w-2xl">
      <Link href="/admin/skills" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-crimson">
        <ArrowLeft className="h-4 w-4" /> Skills
      </Link>
      <h1 className="mb-6 text-2xl font-bold">{isNew ? 'Add a skill group' : `Edit · ${s!.category}`}</h1>
      <Notice error={error} />

      <form action={saveSkillAction} className="space-y-6 rounded-xl border border-sumi/10 bg-card p-5 sm:p-6">
        <input type="hidden" name="originalId" value={s?.id ?? ''} />
        <input type="hidden" name="proficiency" value={s?.proficiency ?? 80} />

        <Field label="Group name" hint='e.g. "Machine Learning" or "Data & Backend"'>
          <input name="category" required defaultValue={s?.category} className={inputCls} />
        </Field>

        <Field
          label="Skills"
          hint="Comma-separated or one per line. Spell them the same way as in your projects and roles so the constellation can connect them."
        >
          <textarea name="skills" required rows={4} defaultValue={(s?.skills ?? []).join(', ')} className={inputCls} />
        </Field>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-sumi">Colour</legend>
          <div className="flex flex-wrap gap-3">
            {SWATCHES.map(([hex, name]) => (
              <label key={hex} className="flex cursor-pointer items-center gap-2 rounded-lg border border-sumi/10 px-3 py-2 text-sm has-[:checked]:border-crimson">
                <input type="radio" name="color" value={hex} defaultChecked={color.toUpperCase() === hex} className="sr-only" />
                <span className="h-4 w-4 rounded-full" style={{ background: hex }} />
                {name}
              </label>
            ))}
            {!SWATCHES.some(([hex]) => hex === color.toUpperCase()) && (
              <label className="flex items-center gap-2 rounded-lg border border-crimson px-3 py-2 text-sm">
                <input type="radio" name="color" value={color} defaultChecked className="sr-only" />
                <span className="h-4 w-4 rounded-full" style={{ background: color }} />
                Current
              </label>
            )}
          </div>
        </fieldset>

        <div className="border-t border-sumi/10 pt-5">
          <Check name="published" label="Show on the site" defaultChecked={s?.published ?? true} />
        </div>

        <div className="flex gap-3">
          <button type="submit" className={btnPrimary}>
            <Save className="h-4 w-4" /> {isNew ? 'Add group' : 'Save changes'}
          </button>
          <Link href="/admin/skills" className={btnGhost}>
            Cancel
          </Link>
        </div>
      </form>
    </div>
  )
}
