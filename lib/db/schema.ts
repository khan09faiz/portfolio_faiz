/**
 * Database schema — the CMS content model.
 *
 * Mirrors the interfaces in lib/types.ts one-for-one so the existing JSON seeds
 * without transformation and the public site keeps rendering identically. If
 * you change a column here, change the matching interface and the Zod schema in
 * lib/content/schemas.ts too — all three are meant to describe the same shape.
 *
 * Two deliberate additions the JSON does not have:
 *
 *   published — docs/03_SOURCE_OF_TRUTH.md requires the public site to read
 *               only published content. Drafts live in the same table and are
 *               filtered out by the public read path, never by the admin one.
 *
 *   position  — the JSON files carried an implicit order (file order) that a
 *               database does not preserve. Without an explicit sort key, rows
 *               come back in whatever order Postgres finds convenient, which
 *               would quietly reshuffle the site on every deploy.
 */

import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core'

/** Postgres bytea <-> Node Buffer. Drizzle has no built-in bytea column. */
const bytea = customType<{ data: Buffer; driverData: Buffer | string }>({
  dataType() {
    return 'bytea'
  },
  // Sent as Postgres's hex text form, which every driver passes through
  // untouched — rather than trusting each driver to serialise a Buffer.
  toDriver(value) {
    return `\\x${value.toString('hex')}`
  },
  fromDriver(value) {
    // The Neon HTTP driver returns bytea as a '\x…' hex string.
    if (typeof value === 'string') {
      return Buffer.from(value.startsWith('\\x') ? value.slice(2) : value, 'hex')
    }
    return value
  },
})

/** Shared audit columns. */
const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}

// ============================================================================
// Projects
// ============================================================================

export const projects = pgTable(
  'projects',
  {
    // Text ids, not serial — the existing content uses human-readable slugs
    // like 'gig-idea-generation', which are also better URLs later.
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    longDescription: text('long_description'),
    category: text('category').notNull(),
    featured: boolean('featured').default(false).notNull(),
    technologies: text('technologies').array().notNull().default([]),
    /** { github?: string; live?: string } */
    links: jsonb('links').$type<{ github?: string; live?: string }>(),
    /** ISO calendar date, kept as text to match the existing YYYY-MM-DD data. */
    date: text('date').notNull(),
    images: text('images').array().default([]),
    keyFeatures: text('key_features').array().default([]),
    /** Array of { label, value } */
    impact: jsonb('impact').$type<Array<{ label: string; value: string }>>(),
    published: boolean('published').default(true).notNull(),
    position: integer('position').default(0).notNull(),
    ...timestamps,
  },
  (table) => [
    // The public read path always filters on published and sorts on position.
    index('projects_published_position_idx').on(table.published, table.position),
  ]
)

// ============================================================================
// Skill categories
// ============================================================================

export const skillCategories = pgTable(
  'skill_categories',
  {
    id: text('id').primaryKey(),
    category: text('category').notNull(),
    /** 0–100 */
    proficiency: integer('proficiency').notNull(),
    /** #rrggbb */
    color: text('color').notNull(),
    skills: text('skills').array().notNull().default([]),
    published: boolean('published').default(true).notNull(),
    position: integer('position').default(0).notNull(),
    ...timestamps,
  },
  (table) => [index('skills_published_position_idx').on(table.published, table.position)]
)

// ============================================================================
// Timeline — work, education and achievements
// ============================================================================

export const timelineItems = pgTable(
  'timeline_items',
  {
    id: text('id').primaryKey(),
    /** 'work' | 'education' | 'achievement' */
    type: text('type').notNull(),
    title: text('title').notNull(),
    organization: text('organization').notNull(),
    location: text('location').notNull(),
    /** YYYY-MM, kept as text to match the existing data and avoid timezone
        rounding — see the formatDate note in TimelineSection. */
    startDate: text('start_date').notNull(),
    endDate: text('end_date'),
    description: text('description').array().default([]),
    technologies: text('technologies').array().default([]),
    icon: text('icon'),
    published: boolean('published').default(true).notNull(),
    position: integer('position').default(0).notNull(),
    ...timestamps,
  },
  (table) => [
    index('timeline_published_position_idx').on(table.published, table.position),
    index('timeline_type_idx').on(table.type),
  ]
)

// ============================================================================
// Resume — versioned PDF uploads
// ============================================================================
// Stored in Postgres rather than on disk because Vercel's filesystem is
// read-only at runtime: an upload cannot replace public/resume.pdf. A resume is
// ~130KB, comfortably small for a bytea column.
//
// Every upload is a new row. The newest is what visitors download; older rows
// are kept (pruned to the last few) so a bad upload can be rolled back from the
// admin instead of being unrecoverable.

export const resumes = pgTable(
  'resumes',
  {
    id: serial('id').primaryKey(),
    /**
     * Which audience this version is for — a resume_roles.slug, or 'general'
     * for the default resume behind GET /resume. Versions are kept per role.
     */
    role: text('role').default('general').notNull(),
    filename: text('filename').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    data: bytea('data').notNull(),
    /** GitHub login of whoever uploaded it — the audit trail. */
    uploadedBy: text('uploaded_by').notNull(),
    uploadedAt: timestamp('uploaded_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('resumes_uploaded_at_idx').on(table.uploadedAt),
    index('resumes_role_id_idx').on(table.role, table.id),
  ]
)

export type ResumeRow = typeof resumes.$inferSelect

// ============================================================================
// Resume roles — one tailored resume per kind of job
// ============================================================================
// e.g. AI / ML Engineer, Software Engineer, Data Science, Consulting,
// Founder's Office. Visitors pick a role and see that role's newest upload.
// A role appears on the public site only when published AND it has a file.

export const resumeRoles = pgTable('resume_roles', {
  /** URL-safe id, used in /resume/<slug>. */
  slug: text('slug').primaryKey(),
  label: text('label').notNull(),
  /** One line shown under the label in the picker. */
  blurb: text('blurb').default('').notNull(),
  published: boolean('published').default(true).notNull(),
  position: integer('position').default(0).notNull(),
  ...timestamps,
})

export type ResumeRoleRow = typeof resumeRoles.$inferSelect

// ============================================================================
// Dojo leaderboard — Bug Slayer scores
// ============================================================================
// PUBLIC: name, score, level, created_at. PRIVATE (admin only): role,
// linkedin, ip_hash. The public API never selects the private columns.

export const dojoScores = pgTable(
  'dojo_scores',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    score: integer('score').notNull(),
    level: integer('level').notNull(),
    /** Optional, admin-only: what the player does ("Recruiter at X"). */
    role: text('role'),
    /** Optional, admin-only: normalised https://www.linkedin.com/in/<handle>. */
    linkedin: text('linkedin'),
    /** One-time game ticket id — a run can be submitted once. */
    nonce: text('nonce').notNull().unique(),
    /** Keyed hash of the client IP, for rate limiting only. Never the raw IP. */
    ipHash: text('ip_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('dojo_scores_score_idx').on(table.score),
    index('dojo_scores_ip_created_idx').on(table.ipHash, table.createdAt),
  ]
)

export type DojoScoreRow = typeof dojoScores.$inferSelect

export type ProjectRow = typeof projects.$inferSelect
export type SkillCategoryRow = typeof skillCategories.$inferSelect
export type TimelineItemRow = typeof timelineItems.$inferSelect
