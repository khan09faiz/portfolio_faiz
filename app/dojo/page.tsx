/**
 * /dojo — Bug Slayer on a page of its own.
 *
 * Reached through the portal transition from the home page's Dojo chapter,
 * the floating Play chip, the nav and the command palette. Server component:
 * it only fetches the projects whose facts the game reveals on unlock.
 */

import type { Metadata } from 'next'
import { DojoArena } from '@/components/features/dojo/DojoArena'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { getHomeContent } from '@/lib/content'

/** Same ISR window as the home page (DB_CACHE_SECONDS). */
export const revalidate = 300

export const metadata: Metadata = {
  title: 'The Dojo — Bug Slayer',
  description:
    'An endless bug-slicing game that keeps speeding up. Unlock blades, wear one as your cursor, and climb the daily leaderboard.',
  alternates: { canonical: '/dojo' },
}

export default async function DojoPage() {
  const { projects } = await getHomeContent()
  return (
    <>
      <main className="relative min-h-screen overflow-x-clip">
        <DojoArena projects={projects} />
      </main>
      <SiteFooter />
    </>
  )
}
