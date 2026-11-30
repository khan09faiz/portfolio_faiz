'use server'

/**
 * Resume mutations. The ONLY code paths that can change the public resume.
 *
 * Each one starts with requireAdmin(): a server action is a plain POST
 * endpoint, reachable without ever loading the admin page, so the page-level
 * gates in proxy.ts and the layout do not protect it.
 *
 * Outcomes are reported via a redirect with ?status= rather than thrown, so
 * the page can show a clear message without any client-side JavaScript.
 */

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdmin, UnauthorizedError } from '@/lib/auth/requireAdmin'
import { clearResumes, restoreResume, RESUME_MAX_BYTES, saveResume } from '@/lib/resume'

const PAGE = '/admin/resume'

function done(status: string): never {
  // /resume serves the file; revalidate it so the new version is live at once.
  revalidatePath('/resume')
  revalidatePath(PAGE)
  redirect(`${PAGE}?status=${status}`)
}

async function guard(): Promise<string> {
  try {
    return await requireAdmin()
  } catch (error) {
    if (error instanceof UnauthorizedError) redirect('/admin/signin')
    throw error
  }
}

export async function uploadResumeAction(formData: FormData) {
  const login = await guard()

  const file = formData.get('file')
  if (!(file instanceof File) || file.size === 0) redirect(`${PAGE}?status=empty`)
  if (file.size > RESUME_MAX_BYTES) redirect(`${PAGE}?status=too-large`)

  const data = Buffer.from(await file.arrayBuffer())

  // Check the bytes, not the browser-supplied MIME type or the extension —
  // both are trivially spoofed. Every PDF starts with "%PDF-".
  if (data.subarray(0, 5).toString('latin1') !== '%PDF-') redirect(`${PAGE}?status=not-pdf`)

  // Keep a sane filename for the audit trail; the download name is fixed
  // server-side, so this is never used to build a path or header.
  const filename = (file.name || 'resume.pdf').replace(/[^\w.\- ]/g, '_').slice(0, 120)

  try {
    await saveResume({ filename, data, uploadedBy: login })
  } catch (error) {
    console.error('[resume] upload failed:', error)
    redirect(`${PAGE}?status=error`)
  }
  done('uploaded')
}

export async function restoreResumeAction(formData: FormData) {
  const login = await guard()
  const id = Number(formData.get('id'))
  if (!Number.isInteger(id) || id <= 0) redirect(`${PAGE}?status=error`)

  try {
    await restoreResume(id, login)
  } catch (error) {
    console.error('[resume] restore failed:', error)
    redirect(`${PAGE}?status=error`)
  }
  done('restored')
}

export async function resetResumeAction() {
  await guard()
  try {
    await clearResumes()
  } catch (error) {
    console.error('[resume] reset failed:', error)
    redirect(`${PAGE}?status=error`)
  }
  done('reset')
}
