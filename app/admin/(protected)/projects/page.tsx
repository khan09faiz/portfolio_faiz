import Link from 'next/link'
import { Plus, Star } from 'lucide-react'
import { getContentSource } from '@/lib/content'
import { listProjects } from '@/lib/admin/content'
import { btnPrimary, NoDatabase, Notice, PageHead, RowActions, Status } from '../_components/ui'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Projects' }

export default async function AdminProjects({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; deleted?: string; error?: string }>
}) {
  const sp = await searchParams
  if (getContentSource() !== 'database') return <NoDatabase />
  const rows = await listProjects()

  return (
    <div>
      <PageHead
        title="Projects"
        description="The Works chapter. Order here = order on the site (featured ones are shown first). Hidden projects stay saved but are not shown."
        count={rows.length}
        action={
          <Link href="/admin/projects/new" className={btnPrimary}>
            <Plus className="h-4 w-4" /> Add project
          </Link>
        }
      />
      <Notice {...sp} />

      <ul className="divide-y divide-sumi/10 overflow-hidden rounded-xl border border-sumi/10 bg-card">
        {rows.map((p, i) => (
          <li key={p.id} className={`flex flex-wrap items-center gap-4 px-4 py-3 ${p.published ? '' : 'opacity-60'}`}>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/admin/projects/${p.id}`} className="font-semibold hover:text-crimson">
                  {p.title}
                </Link>
                {p.featured && <Star className="h-3.5 w-3.5 fill-yellow-500 text-yellow-500" />}
                <Status published={p.published} />
                <span className="rounded-full bg-sumi/5 px-2 py-0.5 text-xs text-muted">{p.category}</span>
              </div>
              <p className="mt-0.5 line-clamp-1 text-xs text-muted">{p.description}</p>
            </div>
            <span className="font-mono text-xs text-muted">{p.date.slice(0, 7)}</span>
            <RowActions kind="projects" id={p.id} name={p.title} published={p.published} first={i === 0} last={i === rows.length - 1} />
          </li>
        ))}
        {rows.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted">No projects yet.</li>}
      </ul>
    </div>
  )
}
