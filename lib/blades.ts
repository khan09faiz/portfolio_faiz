/**
 * Bug Slayer blades — shared by the game and the site cursor.
 *
 * Blades unlock by personal best in the Dojo and persist in this browser
 * (localStorage, nothing server-side). A player can also wear an unlocked
 * blade as the site-wide cursor; that choice is stored separately so the game
 * blade and the cursor can differ.
 *
 * Client-safe: no server imports.
 */

export const BLADES = [
  { id: 'ink', name: 'Ink', at: 0, color: [26, 24, 22] },
  { id: 'vermillion', name: 'Vermillion', at: 25, color: [191, 42, 34] },
  { id: 'sakura', name: 'Sakura', at: 60, color: [222, 110, 150] },
  { id: 'gold', name: 'Gold', at: 120, color: [201, 151, 28] },
  { id: 'lightning', name: 'Lightning', at: 200, color: [39, 120, 220] },
] as const

export type Blade = (typeof BLADES)[number]
export type BladeId = Blade['id']

export const BEST_KEY = 'faiz-dojo-best'
export const BLADE_KEY = 'faiz-dojo-blade'
/** The blade worn as the site cursor, or absent for the default ink brush. */
export const CURSOR_KEY = 'faiz-cursor-blade'
/** Fired on window whenever the game blade or the cursor blade changes. */
export const BLADE_EVENT = 'faiz-blade-change'

export const bladeById = (id: string | null | undefined) => BLADES.find((b) => b.id === id) ?? null
export const rgb = (b: Blade, a = 1) => `rgba(${b.color.join(',')},${a})`

function read(k: string) {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
function write(k: string, v: string | null) {
  try {
    if (v === null) localStorage.removeItem(k)
    else localStorage.setItem(k, v)
  } catch {
    /* private mode — the choice just won't persist */
  }
}

export const readBest = () => Number(read(BEST_KEY) ?? 0) || 0

/** True when this browser's personal best has unlocked the blade. */
export const isUnlocked = (b: Blade, best = readBest()) => best >= b.at

export function readGameBlade(): BladeId {
  const b = bladeById(read(BLADE_KEY))
  return b && isUnlocked(b) ? b.id : 'ink'
}

export function readCursorBlade(): Blade | null {
  const b = bladeById(read(CURSOR_KEY))
  return b && isUnlocked(b) ? b : null
}

function announce() {
  window.dispatchEvent(new Event(BLADE_EVENT))
}

export function setGameBlade(id: BladeId) {
  write(BLADE_KEY, id)
  announce()
}

/** Wear a blade as the site cursor, or pass null to go back to the brush. */
export function setCursorBlade(id: BladeId | null) {
  write(CURSOR_KEY, id)
  announce()
}
