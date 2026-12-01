/**
 * /dojo — the arcade hall. Opens with the ShrineIntro and lists the games
 * from lib/games.ts; each live game has its own page under /dojo/<slug>.
 */

import type { Metadata } from 'next'
import { DojoHub } from '@/components/features/dojo/DojoHub'
import { SiteFooter } from '@/components/layout/SiteFooter'

export const metadata: Metadata = {
  title: 'The Dojo',
  description: "Small hand-built games on Faiz's portfolio. Win blades, wear them as your cursor, top the daily board.",
  alternates: { canonical: '/dojo' },
}

export default function DojoPage() {
  return (
    <>
      <main className="relative min-h-screen overflow-x-clip">
        <DojoHub />
      </main>
      <SiteFooter />
    </>
  )
}
