/**
 * Admin overview — what's on the site, what needs attention, and one-click
 * ways to do the common things.
 *
 * Leads with the backing store when it is NOT the database: with no
 * DATABASE_URL the site serves bundled JSON and nothing here can be edited.
 */

import Link from 'next/link'
import {
  Briefcase,
  ExternalLink,
  FileJson,
  FileText,
  FolderGit2,
  GraduationCap,
  Plus,
  Sparkles,
  Upload,
} from 'lucide-react'
import { getContentSource } from '@/lib/content'
import { listProjects, listSkills, listTimeline } from '@/lib/admin/content'
import { listAllResumeVersions, listRoles } from '@/lib/resume'

export const dynamic = 'force-dynamic'

const card = 'rounded-xl border border-sumi/10 bg-card'

export default async function AdminOverview() {
  if (getContentSource() !== 'database') {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-crimson/30 bg-crimson/[0.06] p-4 text-sm">
        <FileJson className="mt-0.5 h-5 w-5 shrink-0 text-crimson" />
        <div>
          <p className="font-semibold text-crimson">Reading from bundled JSON</p>
          <p className="mt-1 text-muted">
            No <code className="font-mono text-xs">DATABASE_URL</code> is configured, so editing is disabled here.
          </p>
        </div>
      </div>
    )
  }

  const [projects, timeline, skills, roles, versions] = await Promise.all([
    listProjects(),
    listTimeline(),
    listSkills(),
    listRoles(),
    listAllResumeVersions(),
  ])

  const stat = (rows: { published: boolean }[]) => ({
    live: rows.filter((r) => r.published).length,
    hidden: rows.filter((r) => !r.published).length,
  })

  const sections = [
    { label: 'Projects', href: '/admin/projects', icon: FolderGit2, ...stat(projects) },
    { label: 'Experience & education', href: '/admin/timeline', icon: GraduationCap, ...stat(timeline) },
    { label: 'Skill groups', href: '/admin/skills', icon: Sparkles, ...stat(skills) },
  ]

  const quick = [
    { label: 'Add a project', href: '/admin/projects/new', icon: FolderGit2 },
    { label: 'Add experience', href: '/admin/timeline/new?type=work', icon: Briefcase },
    { label: 'Add a certificate', href: '/admin/timeline/new?type=achievement', icon: GraduationCap },
    { label: 'Upload a resume', href: '/admin/resume', icon: Upload },
  ]

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Overview</h1>
          <p className="mt-1 text-sm text-muted">Everything here saves straight to the live site — no redeploy needed.</p>
        </div>
        <Link href="/" target="_blank" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-crimson">
          View the site <ExternalLink className="h-4 w-4" />
        </Link>
      </div>

      {/* Quick actions */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {quick.map(({ label, href, icon: Icon }) => (
          <Link
            key={label}
            href={href}
            className={`${card} flex items-center gap-3 px-4 py-3 text-sm font-semibold transition-colors hover:border-crimson hover:text-crimson`}
          >
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-sumi text-paper">
              <Plus className="h-4 w-4" />
            </span>
            {label}
            <Icon className="ml-auto h-4 w-4 text-muted" />
          </Link>
        ))}
      </div>

      {/* Content counts */}
      <div className="grid gap-4 sm:grid-cols-3">
        {sections.map(({ label, href, icon: Icon, live, hidden }) => (
          <Link key={label} href={href} className={`${card} group p-5 transition-colors hover:border-crimson`}>
            <div className="mb-3 flex items-center justify-between">
              <Icon className="h-5 w-5 text-muted group-hover:text-crimson" />
              <span className="text-2xl font-bold">{live}</span>
            </div>
            <p className="text-sm font-medium">{label}</p>
            <p className="text-xs text-muted">{hidden ? `${hidden} hidden` : 'all shown'}</p>
          </Link>
        ))}
      </div>

      {/* Resumes by role */}
      <div className={card}>
        <div className="flex items-center justify-between border-b border-sumi/10 px-5 py-3">
          <p className="flex items-center gap-2 font-semibold">
            <FileText className="h-4 w-4 text-crimson" /> Resumes by role
          </p>
          <Link href="/admin/resume" className="text-sm text-muted hover:text-crimson">
            Manage →
          </Link>
        </div>
        <ul className="divide-y divide-sumi/10">
          {roles.map((r) => {
            const latest = versions[r.slug]?.[0]
            return (
              <li key={r.slug} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <span className="min-w-0 flex-1 font-medium">{r.label}</span>
                {!r.published ? (
                  <span className="rounded-full bg-sumi/10 px-2 py-0.5 text-xs text-muted">hidden</span>
                ) : latest ? (
                  <span className="text-xs text-muted">updated {latest.uploadedAt.toISOString().slice(0, 10)}</span>
                ) : (
                  <Link
                    href={`/admin/resume#role-${r.slug}`}
                    className="rounded-full bg-yellow-500/15 px-2 py-0.5 text-xs text-yellow-800 hover:underline"
                  >
                    needs a PDF
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
