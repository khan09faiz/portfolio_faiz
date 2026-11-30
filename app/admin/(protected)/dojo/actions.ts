'use server'

/** Leaderboard moderation — owner only (requireAdmin re-checked here). */

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdmin, UnauthorizedError } from '@/lib/auth/requireAdmin'
import { deleteScore } from '@/lib/dojo'

export async function deleteScoreAction(formData: FormData) {
  try {
    await requireAdmin()
  } catch (error) {
    if (error instanceof UnauthorizedError) redirect('/admin/signin')
    throw error
  }
  const id = Number(formData.get('id'))
  if (Number.isInteger(id) && id > 0) await deleteScore(id)
  revalidatePath('/admin/dojo')
  redirect('/admin/dojo?deleted=1')
}
