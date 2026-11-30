import Link from 'next/link'
import { Plus } from 'lucide-react'
import { getContentSource } from '@/lib/content'
import { listSkills } from '@/lib/admin/content'
import { btnPrimary, NoDatabase, Notice, PageHead, RowActions, Status } from '../_components/ui'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Skills' }

export default async function AdminSkills({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; deleted?: string; error?: string }>
}) {
  const sp = await searchParams
  if (getContentSource() !== 'database') return <NoDatabase />
  const rows = await listSkills()

  return (
    <div>
      <PageHead
        title="Skills"
        description="Groups in the Skill Constellation. Each group becomes a ring; each skill a star. Threads appear automatically between skills used together in a project or role."
        count={rows.length}
        action={
          <Link href="/admin/skills/new" className={btnPrimary}>
            <Plus className="h-4 w-4" /> Add group
          </Link>
        }
      />
      <Notice {...sp} />

      <ul className="divide-y divide-sumi/10 overflow-hidden rounded-xl border border-sumi/10 bg-card">
        {rows.map((s, i) => (
          <li key={s.id} className={`flex flex-wrap items-center gap-4 px-4 py-3 ${s.published ? '' : 'opacity-60'}`}>
            <span className="h-4 w-4 flex-none rounded-full" style={{ background: s.color }} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Link href={`/admin/skills/${s.id}`} className="font-semibold hover:text-crimson">
                  {s.category}
                </Link>
                <Status published={s.published} />
                <span className="font-mono text-xs text-muted">{s.skills.length} skills</span>
              </div>
              <p className="mt-0.5 line-clamp-1 text-xs text-muted">{s.skills.join(', ')}</p>
            </div>
            <RowActions kind="skills" id={s.id} name={s.category} published={s.published} first={i === 0} last={i === rows.length - 1} />
          </li>
        ))}
        {rows.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted">No skill groups yet.</li>}
      </ul>
    </div>
  )
}
