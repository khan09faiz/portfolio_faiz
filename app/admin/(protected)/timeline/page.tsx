import Link from 'next/link'
import { Award, Briefcase, GraduationCap, Plus, ScrollText } from 'lucide-react'
import { getContentSource } from '@/lib/content'
import { listTimeline } from '@/lib/admin/content'
import { btnPrimary, NoDatabase, Notice, PageHead, RowActions, Status } from '../_components/ui'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Experience & education' }

const GROUPS = [
  { key: 'work', label: 'Experience', icon: Briefcase },
  { key: 'education', label: 'Education', icon: GraduationCap },
  { key: 'achievement', label: 'Patent & certifications', icon: Award },
] as const

export default async function AdminTimeline({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; deleted?: string; error?: string }>
}) {
  const sp = await searchParams
  if (getContentSource() !== 'database') return <NoDatabase />
  const rows = await listTimeline()

  return (
    <div>
      <PageHead
        title="Experience & education"
        description="Jobs and internships, your degree, the patent and certifications. The Path chapter orders them by date automatically."
        count={rows.length}
        action={
          <Link href="/admin/timeline/new" className={btnPrimary}>
            <Plus className="h-4 w-4" /> Add entry
          </Link>
        }
      />
      <Notice {...sp} />

      <div className="space-y-6">
        {GROUPS.map(({ key, label, icon: Icon }) => {
          const group = rows.filter((r) => r.type === key)
          return (
            <section key={key}>
              <h2 className="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-muted">
                <Icon className="h-4 w-4" /> {label} <span className="font-mono">{group.length}</span>
              </h2>
              <ul className="divide-y divide-sumi/10 overflow-hidden rounded-xl border border-sumi/10 bg-card">
                {group.map((t, i) => (
                  <li key={t.id} className={`flex flex-wrap items-center gap-4 px-4 py-3 ${t.published ? '' : 'opacity-60'}`}>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {t.icon === 'patent' && <ScrollText className="h-4 w-4 text-crimson" />}
                        <Link href={`/admin/timeline/${t.id}`} className="font-semibold hover:text-crimson">
                          {t.title}
                        </Link>
                        <Status published={t.published} />
                      </div>
                      <p className="mt-0.5 text-xs text-muted">{t.organization}</p>
                    </div>
                    <span className="font-mono text-xs text-muted">
                      {t.startDate}
                      {t.type !== 'achievement' && ` → ${t.endDate ?? 'now'}`}
                    </span>
                    <RowActions kind="timeline" id={t.id} name={t.title} published={t.published} first={i === 0} last={i === group.length - 1} reorder={false} />
                  </li>
                ))}
                {group.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">Nothing here yet.</li>}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}
