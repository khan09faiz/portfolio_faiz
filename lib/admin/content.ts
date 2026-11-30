/**
 * Admin data layer — reads ALL rows (published or hidden) and writes them.
 *
 * The public read path (lib/content/provider.ts) only ever returns published
 * rows; the admin needs to see and edit hidden ones too, so it has its own
 * queries here. Every function assumes the caller has already passed
 * requireAdmin() — they are only imported by admin server actions and pages.
 */

import 'server-only'
import { asc, eq, sql } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { projects, skillCategories, timelineItems } from '@/lib/db/schema'

export type ProjectRow = typeof projects.$inferSelect
export type TimelineRow = typeof timelineItems.$inferSelect
export type SkillRow = typeof skillCategories.$inferSelect

export type Kind = 'projects' | 'timeline' | 'skills'

const TABLES = {
  projects,
  timeline: timelineItems,
  skills: skillCategories,
} as const

function db() {
  const d = getDb()
  if (!d) throw new Error('No database configured')
  return d
}

// ---------------------------------------------------------------- reads

export async function listProjects(): Promise<ProjectRow[]> {
  return db().select().from(projects).orderBy(asc(projects.position), asc(projects.title))
}
export async function listTimeline(): Promise<TimelineRow[]> {
  return db().select().from(timelineItems).orderBy(asc(timelineItems.position), asc(timelineItems.title))
}
export async function listSkills(): Promise<SkillRow[]> {
  return db().select().from(skillCategories).orderBy(asc(skillCategories.position), asc(skillCategories.category))
}

export async function getProject(id: string) {
  const [r] = await db().select().from(projects).where(eq(projects.id, id)).limit(1)
  return r ?? null
}
export async function getTimelineItem(id: string) {
  const [r] = await db().select().from(timelineItems).where(eq(timelineItems.id, id)).limit(1)
  return r ?? null
}
export async function getSkill(id: string) {
  const [r] = await db().select().from(skillCategories).where(eq(skillCategories.id, id)).limit(1)
  return r ?? null
}

/** Next free position at the end of a list. */
async function nextPosition(kind: Kind) {
  const t = TABLES[kind]
  const [{ max }] = await db()
    .select({ max: sql<number>`coalesce(max(${t.position}), -1)` })
    .from(t)
  return Number(max) + 1
}

/** True when an id is already taken (for create). */
export async function idExists(kind: Kind, id: string) {
  const t = TABLES[kind]
  const [r] = await db().select({ id: t.id }).from(t).where(eq(t.id, id)).limit(1)
  return Boolean(r)
}

/** Makes a unique id from a title: "My Project" → "my-project", "my-project-2", … */
export async function uniqueId(kind: Kind, title: string) {
  const base =
    title
      .toLowerCase()
      .replace(/['’]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 50) || 'item'
  let id = base
  for (let n = 2; await idExists(kind, id); n++) id = `${base}-${n}`
  return id
}

// ---------------------------------------------------------------- writes

type ProjectInput = Omit<ProjectRow, 'createdAt' | 'updatedAt' | 'position'>
type TimelineInput = Omit<TimelineRow, 'createdAt' | 'updatedAt' | 'position'>
type SkillInput = Omit<SkillRow, 'createdAt' | 'updatedAt' | 'position'>

export async function saveProject(input: ProjectInput, isNew: boolean) {
  if (isNew) {
    await db().insert(projects).values({ ...input, position: await nextPosition('projects') })
  } else {
    await db().update(projects).set({ ...input, updatedAt: new Date() }).where(eq(projects.id, input.id))
  }
}

export async function saveTimelineItem(input: TimelineInput, isNew: boolean) {
  if (isNew) {
    await db().insert(timelineItems).values({ ...input, position: await nextPosition('timeline') })
  } else {
    await db().update(timelineItems).set({ ...input, updatedAt: new Date() }).where(eq(timelineItems.id, input.id))
  }
}

export async function saveSkill(input: SkillInput, isNew: boolean) {
  if (isNew) {
    await db().insert(skillCategories).values({ ...input, position: await nextPosition('skills') })
  } else {
    await db().update(skillCategories).set({ ...input, updatedAt: new Date() }).where(eq(skillCategories.id, input.id))
  }
}

export async function deleteRow(kind: Kind, id: string) {
  const t = TABLES[kind]
  await db().delete(t).where(eq(t.id, id))
}

export async function setPublished(kind: Kind, id: string, published: boolean) {
  const t = TABLES[kind]
  await db().update(t).set({ published, updatedAt: new Date() }).where(eq(t.id, id))
}

/** Swaps an item with its neighbour; positions are renumbered 0..n first. */
export async function moveRow(kind: Kind, id: string, direction: 'up' | 'down') {
  const rows =
    kind === 'projects' ? await listProjects() : kind === 'timeline' ? await listTimeline() : await listSkills()
  const order = rows.map((r) => r.id)
  const i = order.indexOf(id)
  const j = direction === 'up' ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= order.length) return
  ;[order[i], order[j]] = [order[j], order[i]]
  const t = TABLES[kind]
  for (const [pos, rowId] of order.entries()) {
    await db().update(t).set({ position: pos }).where(eq(t.id, rowId))
  }
}
