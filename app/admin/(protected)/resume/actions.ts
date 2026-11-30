'use server'

/**
 * Resume mutations — the ONLY code paths that can change a public resume or
 * the list of roles.
 *
 * Each one starts with requireAdmin(): a server action is a plain POST
 * endpoint, reachable without ever loading the admin page, so the page-level
 * gates in proxy.ts and the layout do not protect it.
 *
 * Outcomes are reported via a redirect with ?status= (and #role-<slug> so the
 * page lands on the role you were working on) rather than thrown, so the page
 * can show a clear message without any client-side JavaScript.
 */

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdmin, UnauthorizedError } from '@/lib/auth/requireAdmin'
import {
  clearResumes,
  createRole,
  deleteRole,
  GENERAL_ROLE,
  getRole,
  moveRole,
  restoreResume,
  RESUME_MAX_BYTES,
  saveResume,
  setRolePublished,
  updateRole,
} from '@/lib/resume'

const PAGE = '/admin/resume'

async function guard(): Promise<string> {
  try {
    return await requireAdmin()
  } catch (error) {
    if (error instanceof UnauthorizedError) redirect('/admin/signin')
    throw error
  }
}

function go(status: string, role?: string): never {
  redirect(`${PAGE}?status=${status}${role ? `#role-${role}` : ''}`)
}

function refresh(role?: string) {
  revalidatePath('/resume')
  if (role && role !== GENERAL_ROLE) revalidatePath(`/resume/${role}`)
  // The home page bakes in which roles exist (the picker), so rebuild it.
  revalidatePath('/')
  revalidatePath(PAGE)
  revalidatePath('/admin')
}

/** 'general' or an existing role slug; anything else is rejected. */
async function roleFrom(formData: FormData): Promise<string> {
  const role = String(formData.get('role') ?? GENERAL_ROLE)
  if (role === GENERAL_ROLE) return role
  if (!/^[a-z0-9-]{1,40}$/.test(role) || !(await getRole(role))) go('error')
  return role
}

// ---------------------------------------------------------------- files

export async function uploadResumeAction(formData: FormData) {
  const login = await guard()
  const role = await roleFrom(formData)

  const file = formData.get('file')
  if (!(file instanceof File) || file.size === 0) go('empty', role)
  if (file.size > RESUME_MAX_BYTES) go('too-large', role)

  const data = Buffer.from(await file.arrayBuffer())

  // Check the bytes, not the browser-supplied MIME type or the extension —
  // both are trivially spoofed. Every PDF starts with "%PDF-".
  if (data.subarray(0, 5).toString('latin1') !== '%PDF-') go('not-pdf', role)

  // Kept only for the audit trail; download names are fixed server-side.
  const filename = (file.name || 'resume.pdf').replace(/[^\w.\- ]/g, '_').slice(0, 120)

  try {
    await saveResume({ role, filename, data, uploadedBy: login })
  } catch (error) {
    console.error('[resume] upload failed:', error)
    go('error', role)
  }
  refresh(role)
  go('uploaded', role)
}

export async function restoreResumeAction(formData: FormData) {
  const login = await guard()
  const id = Number(formData.get('id'))
  const role = String(formData.get('role') ?? '')
  if (!Number.isInteger(id) || id <= 0) go('error', role)
  try {
    await restoreResume(id, login)
  } catch (error) {
    console.error('[resume] restore failed:', error)
    go('error', role)
  }
  refresh(role)
  go('restored', role)
}

export async function clearRoleResumesAction(formData: FormData) {
  await guard()
  const role = await roleFrom(formData)
  try {
    await clearResumes(role)
  } catch (error) {
    console.error('[resume] clear failed:', error)
    go('error', role)
  }
  refresh(role)
  go('cleared', role)
}

// ---------------------------------------------------------------- roles

const text = (fd: FormData, k: string, max: number) => String(fd.get(k) ?? '').trim().slice(0, max)

export async function createRoleAction(formData: FormData) {
  await guard()
  const label = text(formData, 'label', 60)
  const blurb = text(formData, 'blurb', 120)
  if (!label) go('role-invalid')
  let slug = ''
  try {
    slug = await createRole({ label, blurb })
  } catch (error) {
    console.error('[resume] create role failed:', error)
    go('role-exists')
  }
  refresh(slug)
  go('role-added', slug)
}

export async function updateRoleAction(formData: FormData) {
  await guard()
  const role = await roleFrom(formData)
  const label = text(formData, 'label', 60)
  if (!label || role === GENERAL_ROLE) go('role-invalid', role)
  await updateRole(role, { label, blurb: text(formData, 'blurb', 120) })
  refresh(role)
  go('role-saved', role)
}

export async function toggleRoleAction(formData: FormData) {
  await guard()
  const role = await roleFrom(formData)
  await setRolePublished(role, String(formData.get('published')) === 'true')
  refresh(role)
  go('role-saved', role)
}

export async function moveRoleAction(formData: FormData) {
  await guard()
  const role = await roleFrom(formData)
  await moveRole(role, String(formData.get('direction')) === 'up' ? 'up' : 'down')
  refresh(role)
  go('role-saved', role)
}

export async function deleteRoleAction(formData: FormData) {
  await guard()
  const role = await roleFrom(formData)
  if (role === GENERAL_ROLE) go('role-invalid')
  await deleteRole(role)
  refresh(role)
  go('role-deleted')
}
