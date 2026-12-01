/**
 * /dojo/bug-slayer — Trial 01. The game, its leaderboards and the Dojo's
 * sakura backdrop. Server component: fetches the projects whose facts the
 * game reveals when a blade unlocks.
 */

import type { Metadata } from 'next'
import { DojoArena } from '@/components/features/dojo/DojoArena'
import { SakuraScene } from '@/components/features/dojo/SakuraScene'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { getHomeContent } from '@/lib/content'

/** Same ISR window as the home page (DB_CACHE_SECONDS). */
export const revalidate = 300

export const metadata: Metadata = {
  title: 'Bug Slayer — The Dojo',
  description:
    'An endless bug-slicing game that keeps speeding up. Unlock blades, wear one as your cursor, and climb the daily leaderboard.',
  alternates: { canonical: '/dojo/bug-slayer' },
}

export default async function BugSlayerPage() {
  const { projects } = await getHomeContent()
  return (
    <>
      <SakuraScene />
      <main className="relative min-h-screen overflow-x-clip">
        <DojoArena projects={projects} />
      </main>
      <SiteFooter />
    </>
  )
}
