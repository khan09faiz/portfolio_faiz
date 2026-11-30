'use server'

/**
 * Content mutations for Projects, Timeline and Skills.
 *
 * Every action:
 *   1. re-checks the admin (a server action is a plain POST — page gates do
 *      not protect it),
 *   2. parses the form into the same shape the JSON files use and validates
 *      it with the SAME Zod schemas `npm run validate:content` uses,
 *   3. writes, then revalidates "/" so the static home page is rebuilt with
 *      the change on the next request — no redeploy needed.
 *
 * Forms are plain HTML: lists are "one per line", tags are comma-separated,
 * so editing needs no JSON and no code.
 */

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import type { ZodError } from 'zod'
import { requireAdmin, UnauthorizedError } from '@/lib/auth/requireAdmin'
import { projectSchema, skillCategorySchema, timelineItemSchema } from '@/lib/content/schemas'
import {
  deleteRow,
  idExists,
  moveRow,
  saveProject,
  saveSkill,
  saveTimelineItem,
  setPublished,
  uniqueId,
  type Kind,
} from '@/lib/admin/content'

async function guard() {
  try {
    return await requireAdmin()
  } catch (error) {
    if (error instanceof UnauthorizedError) redirect('/admin/signin')
    throw error
  }
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim()
const lines = (fd: FormData, k: string) =>
  str(fd, k)
    .split(/\r?\n/)
    .map((s) => s.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean)
const csv = (fd: FormData, k: string) =>
  str(fd, k)
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
const bool = (fd: FormData, k: string) => fd.get(k) === 'on'

/** Field names as they appear on the forms, for readable error messages. */
const LABELS: Record<string, string> = {
  title: 'Title',
  description: 'Short description',
  category: 'Category',
  technologies: 'Technologies',
  date: 'Month',
  type: 'Kind',
  organization: 'Organisation',
  location: 'Location',
  startDate: 'Start month',
  endDate: 'End month',
  skills: 'Skills',
  color: 'Colour',
  proficiency: 'Proficiency',
}

function issue(err: ZodError) {
  const first = err.issues[0]
  if (!first) return 'Please check the form.'
  const field = LABELS[String(first.path[0])] ?? String(first.path[0] ?? 'A field')
  if (first.code === 'too_small') return `${field} is required.`
  if (first.code === 'invalid_format') return `${field} is not in the right format.`
  return `${field}: ${first.message}`
}

function refresh(listPath: string) {
  revalidatePath('/')
  revalidatePath('/admin')
  revalidatePath(listPath)
}

function back(path: string, error: string): never {
  redirect(`${path}?error=${encodeURIComponent(error)}`)
}

// ============================================================================
// Projects
// ============================================================================

export async function saveProjectAction(fd: FormData) {
  await guard()
  const originalId = str(fd, 'originalId')
  const isNew = !originalId
  const editPath = `/admin/projects/${originalId || 'new'}`

  const impact = lines(fd, 'impact')
    .map((l) => {
      const [label, ...rest] = l.split(':')
      return { label: label.trim(), value: rest.join(':').trim() }
    })
    .filter((i) => i.label && i.value)

  const month = str(fd, 'date') // YYYY-MM from <input type="month">
  const github = str(fd, 'github')
  const live = str(fd, 'live')

  const candidate = {
    id: originalId || (await uniqueId('projects', str(fd, 'title'))),
    title: str(fd, 'title'),
    description: str(fd, 'description'),
    longDescription: str(fd, 'longDescription') || undefined,
    category: str(fd, 'category'),
    featured: bool(fd, 'featured'),
    technologies: csv(fd, 'technologies'),
    links: github || live ? { ...(github ? { github } : {}), ...(live ? { live } : {}) } : undefined,
    date: month ? `${month}-01` : '',
    keyFeatures: lines(fd, 'keyFeatures'),
    impact,
  }

  const parsed = projectSchema.safeParse(candidate)
  if (!parsed.success) back(editPath, issue(parsed.error))
  const p = parsed.data

  try {
    await saveProject(
      {
        id: p.id,
        title: p.title,
        description: p.description,
        longDescription: p.longDescription ?? null,
        category: p.category,
        featured: p.featured,
        technologies: p.technologies,
        links: p.links ?? null,
        date: p.date,
        images: p.images ?? [],
        keyFeatures: p.keyFeatures ?? [],
        impact: p.impact?.length ? p.impact : null,
        published: bool(fd, 'published'),
      },
      isNew
    )
  } catch (error) {
    console.error('[admin] save project failed:', error)
    back(editPath, 'Could not save — nothing was changed.')
  }
  refresh('/admin/projects')
  redirect(`/admin/projects?saved=${encodeURIComponent(p.title)}`)
}

// ============================================================================
// Timeline (experience, education, patent, certifications)
// ============================================================================

export async function saveTimelineAction(fd: FormData) {
  await guard()
  const originalId = str(fd, 'originalId')
  const isNew = !originalId
  const editPath = `/admin/timeline/${originalId || 'new'}`

  const endDate = str(fd, 'endDate')
  const icon = str(fd, 'icon')
  const candidate = {
    id: originalId || (await uniqueId('timeline', str(fd, 'title'))),
    type: str(fd, 'type'),
    title: str(fd, 'title'),
    organization: str(fd, 'organization'),
    location: str(fd, 'location') || 'Online',
    startDate: str(fd, 'startDate'),
    endDate: bool(fd, 'current') ? undefined : endDate || undefined,
    description: lines(fd, 'description'),
    technologies: csv(fd, 'technologies'),
    icon: icon || undefined,
  }

  const parsed = timelineItemSchema.safeParse(candidate)
  if (!parsed.success) back(editPath, issue(parsed.error))
  const t = parsed.data

  try {
    await saveTimelineItem(
      {
        id: t.id,
        type: t.type,
        title: t.title,
        organization: t.organization,
        location: t.location,
        startDate: t.startDate,
        endDate: t.endDate ?? null,
        description: t.description ?? [],
        technologies: t.technologies ?? [],
        icon: t.icon ?? null,
        published: bool(fd, 'published'),
      },
      isNew
    )
  } catch (error) {
    console.error('[admin] save timeline failed:', error)
    back(editPath, 'Could not save — nothing was changed.')
  }
  refresh('/admin/timeline')
  redirect(`/admin/timeline?saved=${encodeURIComponent(t.title)}`)
}

// ============================================================================
// Skills
// ============================================================================

export async function saveSkillAction(fd: FormData) {
  await guard()
  const originalId = str(fd, 'originalId')
  const isNew = !originalId
  const editPath = `/admin/skills/${originalId || 'new'}`

  const candidate = {
    category: str(fd, 'category'),
    proficiency: Number(str(fd, 'proficiency') || 80),
    color: str(fd, 'color'),
    skills: csv(fd, 'skills'),
  }
  const parsed = skillCategorySchema.safeParse(candidate)
  if (!parsed.success) back(editPath, issue(parsed.error))
  const s = parsed.data

  const id = originalId || (await uniqueId('skills', s.category))
  if (isNew && (await idExists('skills', id))) back(editPath, 'A group with that name already exists.')

  try {
    await saveSkill(
      {
        id,
        category: s.category,
        proficiency: s.proficiency,
        color: s.color,
        skills: s.skills,
        published: bool(fd, 'published'),
      },
      isNew
    )
  } catch (error) {
    console.error('[admin] save skill failed:', error)
    back(editPath, 'Could not save — nothing was changed.')
  }
  refresh('/admin/skills')
  redirect(`/admin/skills?saved=${encodeURIComponent(s.category)}`)
}

// ============================================================================
// Shared list actions: show/hide, reorder, delete
// ============================================================================

const KINDS: Kind[] = ['projects', 'timeline', 'skills']

function listTarget(fd: FormData) {
  const kind = str(fd, 'kind') as Kind
  const id = str(fd, 'id')
  if (!KINDS.includes(kind) || !id) throw new Error('Bad request')
  return { kind, id, path: `/admin/${kind}` }
}

export async function togglePublishedAction(fd: FormData) {
  await guard()
  const { kind, id, path } = listTarget(fd)
  await setPublished(kind, id, str(fd, 'published') === 'true')
  refresh(path)
  redirect(path)
}

export async function moveAction(fd: FormData) {
  await guard()
  const { kind, id, path } = listTarget(fd)
  await moveRow(kind, id, str(fd, 'direction') === 'up' ? 'up' : 'down')
  refresh(path)
  redirect(path)
}

export async function deleteAction(fd: FormData) {
  await guard()
  const { kind, id, path } = listTarget(fd)
  await deleteRow(kind, id)
  refresh(path)
  redirect(`${path}?deleted=1`)
}
