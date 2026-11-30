/**
 * Resume storage — versioned PDFs in Postgres, one stream per ROLE.
 *
 * A role is a resume_roles row (AI / ML Engineer, Consulting, …) or the
 * built-in 'general' role behind GET /resume. Each role keeps its own last
 * RESUME_VERSIONS_KEPT uploads so any of them can be rolled back.
 *
 * Reads never throw: if the database is unconfigured, unreachable, or empty,
 * callers get null / [] and the public site falls back to the bundled
 * public/resume.pdf. The download button must keep working whatever state the
 * CMS is in.
 */

import 'server-only'
import { and, asc, desc, eq, inArray, notInArray, sql } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { resumeRoles, resumes } from '@/lib/db/schema'

/** How many past versions to keep per role for rollback. */
export const RESUME_VERSIONS_KEPT = 5
/** Upper bound on an upload. Generous for a resume, small enough for bytea. */
export const RESUME_MAX_BYTES = 5 * 1024 * 1024
/** The default resume (GET /resume), not tied to any role. */
export const GENERAL_ROLE = 'general'

export interface ResumeVersion {
  id: number
  role: string
  filename: string
  sizeBytes: number
  uploadedBy: string
  uploadedAt: Date
}

export interface ResumeRole {
  slug: string
  label: string
  blurb: string
  published: boolean
  position: number
}

/** What the public picker needs: a published role that has a file. */
export interface PublicResumeRole {
  slug: string
  label: string
  blurb: string
  updatedAt: string
}

const meta = {
  id: resumes.id,
  role: resumes.role,
  filename: resumes.filename,
  sizeBytes: resumes.sizeBytes,
  uploadedBy: resumes.uploadedBy,
  uploadedAt: resumes.uploadedAt,
}

/** Turns a label into a URL slug: "Founder's Office" → "founders-office". */
export function slugify(label: string) {
  return label
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40)
}

// ============================================================================
// Reads
// ============================================================================

/** The newest file for a role, with its bytes, or null. */
export async function getLatestResume(role: string = GENERAL_ROLE) {
  const db = getDb()
  if (!db) return null
  try {
    const [row] = await db
      .select()
      .from(resumes)
      .where(eq(resumes.role, role))
      .orderBy(desc(resumes.id))
      .limit(1)
    return row ?? null
  } catch (error) {
    console.error('[resume] read failed, serving bundled resume instead:', error)
    return null
  }
}

/** Version list for one role — metadata only, never the PDF bytes. */
export async function listResumeVersions(role: string = GENERAL_ROLE): Promise<ResumeVersion[]> {
  const db = getDb()
  if (!db) return []
  return db.select(meta).from(resumes).where(eq(resumes.role, role)).orderBy(desc(resumes.id))
}

/** Every role's versions in one query, grouped by role (admin dashboard). */
export async function listAllResumeVersions(): Promise<Record<string, ResumeVersion[]>> {
  const db = getDb()
  if (!db) return {}
  const rows = await db.select(meta).from(resumes).orderBy(desc(resumes.id))
  const out: Record<string, ResumeVersion[]> = {}
  for (const r of rows) (out[r.role] ??= []).push(r)
  return out
}

export async function listRoles(): Promise<ResumeRole[]> {
  const db = getDb()
  if (!db) return []
  try {
    return await db
      .select({
        slug: resumeRoles.slug,
        label: resumeRoles.label,
        blurb: resumeRoles.blurb,
        published: resumeRoles.published,
        position: resumeRoles.position,
      })
      .from(resumeRoles)
      .orderBy(asc(resumeRoles.position), asc(resumeRoles.label))
  } catch (error) {
    console.error('[resume] roles read failed:', error)
    return []
  }
}

/** Published roles that actually have a file, in display order. Never throws. */
export async function getPublicResumeRoles(): Promise<PublicResumeRole[]> {
  const db = getDb()
  if (!db) return []
  try {
    const latest = await db
      .select({ role: resumes.role, at: sql<Date>`max(${resumes.uploadedAt})` })
      .from(resumes)
      .groupBy(resumes.role)
    const when = new Map(latest.map((l) => [l.role, new Date(l.at).toISOString()]))
    const roles = await listRoles()
    return roles
      .filter((r) => r.published && when.has(r.slug))
      .map((r) => ({ slug: r.slug, label: r.label, blurb: r.blurb, updatedAt: when.get(r.slug)! }))
  } catch (error) {
    console.error('[resume] public roles read failed:', error)
    return []
  }
}

export async function getRole(slug: string): Promise<ResumeRole | null> {
  const db = getDb()
  if (!db) return null
  const [row] = await db.select().from(resumeRoles).where(eq(resumeRoles.slug, slug)).limit(1)
  return row ?? null
}

// ============================================================================
// Resume writes
// ============================================================================

/** Stores a new version for a role and prunes that role beyond the limit. */
export async function saveResume(input: { role?: string; filename: string; data: Buffer; uploadedBy: string }) {
  const db = getDb()
  if (!db) throw new Error('No database configured')
  const role = input.role ?? GENERAL_ROLE

  await db.insert(resumes).values({
    role,
    filename: input.filename,
    sizeBytes: input.data.length,
    data: input.data,
    uploadedBy: input.uploadedBy,
  })

  const keep = await db
    .select({ id: resumes.id })
    .from(resumes)
    .where(eq(resumes.role, role))
    .orderBy(desc(resumes.id))
    .limit(RESUME_VERSIONS_KEPT)

  if (keep.length === RESUME_VERSIONS_KEPT) {
    await db.delete(resumes).where(
      and(
        eq(resumes.role, role),
        notInArray(
          resumes.id,
          keep.map((r) => r.id)
        )
      )
    )
  }
}

/**
 * Makes an older version current again by copying it as the newest row of
 * the same role. Copying rather than deleting newer rows keeps it reversible.
 */
export async function restoreResume(id: number, restoredBy: string) {
  const db = getDb()
  if (!db) throw new Error('No database configured')
  const [row] = await db.select().from(resumes).where(eq(resumes.id, id)).limit(1)
  if (!row) throw new Error('Version not found')
  await saveResume({ role: row.role, filename: row.filename, data: row.data, uploadedBy: restoredBy })
}

/** Removes every version of one role. */
export async function clearResumes(role: string = GENERAL_ROLE) {
  const db = getDb()
  if (!db) throw new Error('No database configured')
  await db.delete(resumes).where(eq(resumes.role, role))
}

// ============================================================================
// Role writes
// ============================================================================

export async function createRole(input: { label: string; blurb: string }) {
  const db = getDb()
  if (!db) throw new Error('No database configured')
  const slug = slugify(input.label)
  if (!slug || slug === GENERAL_ROLE) throw new Error('Invalid role name')
  const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${resumeRoles.position}), -1)` }).from(resumeRoles)
  await db.insert(resumeRoles).values({ slug, label: input.label, blurb: input.blurb, position: Number(max) + 1 })
  return slug
}

export async function updateRole(slug: string, input: { label: string; blurb: string }) {
  const db = getDb()
  if (!db) throw new Error('No database configured')
  await db
    .update(resumeRoles)
    .set({ label: input.label, blurb: input.blurb, updatedAt: new Date() })
    .where(eq(resumeRoles.slug, slug))
}

export async function setRolePublished(slug: string, published: boolean) {
  const db = getDb()
  if (!db) throw new Error('No database configured')
  await db.update(resumeRoles).set({ published, updatedAt: new Date() }).where(eq(resumeRoles.slug, slug))
}

/** Swaps a role with its neighbour. Positions are renumbered 0..n first. */
export async function moveRole(slug: string, direction: 'up' | 'down') {
  const db = getDb()
  if (!db) throw new Error('No database configured')
  const roles = await listRoles()
  const i = roles.findIndex((r) => r.slug === slug)
  const j = direction === 'up' ? i - 1 : i + 1
  if (i < 0 || j < 0 || j >= roles.length) return
  const order = roles.map((r) => r.slug)
  ;[order[i], order[j]] = [order[j], order[i]]
  for (const [pos, s] of order.entries()) {
    await db.update(resumeRoles).set({ position: pos }).where(eq(resumeRoles.slug, s))
  }
}

/** Deletes a role AND all of its uploaded versions. */
export async function deleteRole(slug: string) {
  const db = getDb()
  if (!db) throw new Error('No database configured')
  await db.delete(resumes).where(eq(resumes.role, slug))
  await db.delete(resumeRoles).where(eq(resumeRoles.slug, slug))
}

/** For the admin: which roles currently have at least one file. */
export async function rolesWithFiles(slugs: string[]): Promise<Set<string>> {
  const db = getDb()
  if (!db || slugs.length === 0) return new Set()
  const rows = await db
    .selectDistinct({ role: resumes.role })
    .from(resumes)
    .where(inArray(resumes.role, slugs))
  return new Set(rows.map((r) => r.role))
}
