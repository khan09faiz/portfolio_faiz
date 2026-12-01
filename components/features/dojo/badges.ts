/**
 * Badge thresholds, shared by the game and the leaderboard.
 * Kept in their own module so the leaderboard (in the main bundle) does not
 * import BugSlayer.tsx and defeat its lazy load.
 */

export const BADGES = [
  { at: 25, name: 'Bronze blade', color: '#A0522D' },
  { at: 60, name: 'Silver blade', color: '#8A8F98' },
  { at: 120, name: 'Gold blade', color: '#B8860B' },
] as const

export function badgeFor(score: number) {
  return [...BADGES].reverse().find((b) => score >= b.at) ?? null
}
