/**
 * Admin: Bug Slayer players — the ONLY place a player's role is shown.
 * The public leaderboard (/api/dojo) never selects those columns.
 */

import { Trash2 } from 'lucide-react'
import { getContentSource } from '@/lib/content'
import { allScoresForAdmin } from '@/lib/dojo'
import { ConfirmButton } from '../_components/ConfirmButton'
import { NoDatabase, Notice, PageHead } from '../_components/ui'
import { deleteScoreAction } from './actions'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Dojo players' }

export default async function AdminDojo({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const sp = await searchParams
  if (getContentSource() !== 'database') return <NoDatabase />
  const rows = await allScoresForAdmin()
  const withRole = rows.filter((r) => r.role).length

  return (
    <div>
      <PageHead
        title="Dojo players"
        description={`Everyone who put their name on the Bug Slayer leaderboard. ${withRole} told you their role — only you can see that. Delete any entry to remove it from the public board.`}
        count={rows.length}
      />
      <Notice deleted={sp.deleted} />

      <div className="overflow-x-auto rounded-xl border border-sumi/10 bg-card">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <thead className="border-b border-sumi/10 text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">#</th>
              <th className="px-4 py-3 font-medium">Name (public)</th>
              <th className="px-4 py-3 font-medium">Score</th>
              <th className="px-4 py-3 font-medium">Role (private)</th>
              <th className="px-4 py-3 font-medium">When</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-sumi/10">
            {rows.map((r, i) => (
              <tr key={r.id} className="align-middle">
                <td className="px-4 py-3 font-mono text-xs text-muted">{i + 1}</td>
                <td className="px-4 py-3 font-semibold">{r.name}</td>
                <td className="px-4 py-3 font-mono">
                  {r.score} <span className="text-xs text-muted">L{r.level}</span>
                </td>
                <td className="px-4 py-3 text-muted">{r.role ?? '—'}</td>
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted">
                  {r.createdAt.toISOString().replace('T', ' ').slice(0, 16)}
                </td>
                <td className="px-4 py-3 text-right">
                  <form action={deleteScoreAction}>
                    <input type="hidden" name="id" value={r.id} />
                    <ConfirmButton
                      message={`Remove “${r.name}” (${r.score}) from the leaderboard?`}
                      title="Delete"
                      className="grid h-8 w-8 place-items-center rounded-md border border-sumi/10 text-muted hover:border-crimson hover:text-crimson"
                    >
                      <Trash2 className="h-4 w-4" />
                    </ConfirmButton>
                  </form>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted">
                  No players yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
