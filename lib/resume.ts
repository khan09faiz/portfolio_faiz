/**
 * Resume storage — reads and writes the versioned resume in Postgres.
 *
 * Reads never throw: if the database is unconfigured, unreachable, or empty,
 * callers get null and fall back to the bundled public/resume.pdf. The
 * download button on the public site must keep working no matter what state
 * the CMS is in.
 */

import 'server-only'
import { desc, eq, notInArray } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { resumes } from '@/lib/db/schema'

/** How many past versions to keep for rollback. */
export const RESUME_VERSIONS_KEPT = 5
/** Upper bound on an upload. Generous for a resume, small enough for bytea. */
export const RESUME_MAX_BYTES = 5 * 1024 * 1024

export interface ResumeVersion {
  id: number
  filename: string
  sizeBytes: number
  uploadedBy: string
  uploadedAt: Date
}

/** The newest uploaded resume with its bytes, or null to use the bundled file. */
export async function getLatestResume() {
  const db = getDb()
  if (!db) return null
  try {
    const [row] = await db.select().from(resumes).orderBy(desc(resumes.id)).limit(1)
    return row ?? null
  } catch (error) {
    console.error('[resume] read failed, serving bundled resume instead:', error)
    return null
  }
}

/** Version list for the admin — metadata only, never the PDF bytes. */
export async function listResumeVersions(): Promise<ResumeVersion[]> {
  const db = getDb()
  if (!db) return []
  return db
    .select({
      id: resumes.id,
      filename: resumes.filename,
      sizeBytes: resumes.sizeBytes,
      uploadedBy: resumes.uploadedBy,
      uploadedAt: resumes.uploadedAt,
    })
    .from(resumes)
    .orderBy(desc(resumes.id))
}

/** Stores a new version and prunes beyond the retention limit. */
export async function saveResume(input: {
  filename: string
  data: Buffer
  uploadedBy: string
}) {
  const db = getDb()
  if (!db) throw new Error('No database configured')

  await db.insert(resumes).values({
    filename: input.filename,
    sizeBytes: input.data.length,
    data: input.data,
    uploadedBy: input.uploadedBy,
  })

  const keep = await db
    .select({ id: resumes.id })
    .from(resumes)
    .orderBy(desc(resumes.id))
    .limit(RESUME_VERSIONS_KEPT)

  if (keep.length === RESUME_VERSIONS_KEPT) {
    await db.delete(resumes).where(
      notInArray(
        resumes.id,
        keep.map((r) => r.id)
      )
    )
  }
}

/**
 * Makes an older version current again by copying it as the newest row.
 * Copying rather than deleting newer rows means a restore is itself
 * reversible.
 */
export async function restoreResume(id: number, restoredBy: string) {
  const db = getDb()
  if (!db) throw new Error('No database configured')

  const [row] = await db.select().from(resumes).where(eq(resumes.id, id)).limit(1)
  if (!row) throw new Error('Version not found')

  await saveResume({ filename: row.filename, data: row.data, uploadedBy: restoredBy })
}

/** Removes every uploaded version, so the site falls back to the bundled PDF. */
export async function clearResumes() {
  const db = getDb()
  if (!db) throw new Error('No database configured')
  await db.delete(resumes)
}
