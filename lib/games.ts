/**
 * The Dojo's games. The hub at /dojo renders one card per entry; a live game
 * has its page at /dojo/<slug>. To add a game: build its page under
 * app/dojo/<slug>/, then add it here as 'live'.
 */

export interface DojoGame {
  slug: string
  title: string
  kanji: string
  tagline: string
  status: 'live' | 'soon'
  /** r,g,b accent for the card. */
  accent: readonly [number, number, number]
}

export const GAMES: DojoGame[] = [
  {
    slug: 'bug-slayer',
    title: 'Bug Slayer',
    kanji: '斬',
    tagline: 'Slice bugs before they reach production. It never stops speeding up.',
    status: 'live',
    accent: [191, 42, 34],
  },
  {
    slug: 'trial-two',
    title: 'Second Trial',
    kanji: '弐',
    tagline: 'A new trial is being forged.',
    status: 'soon',
    accent: [201, 151, 28],
  },
  {
    slug: 'trial-three',
    title: 'Third Trial',
    kanji: '参',
    tagline: 'Sealed for now.',
    status: 'soon',
    accent: [222, 110, 150],
  },
]

export const gameHref = (slug: string) => `/dojo/${slug}`
