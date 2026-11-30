/**
 * Authorisation guard for every admin MUTATION.
 *
 * proxy.ts and the admin layout gate page navigation, but a server action is a
 * plain POST that never passes through either — anyone who learns an action's
 * id can call it directly. So every write calls this first.
 *
 * It does not just check "is there a session". It re-verifies the session's
 * GitHub login against ADMIN_GITHUB_LOGIN, so even if the sign-in callback
 * were ever loosened, a stranger's session still could not write. Fails
 * closed: an unset ADMIN_GITHUB_LOGIN admits nobody.
 */

import 'server-only'
import { auth } from '@/auth'

export class UnauthorizedError extends Error {
  constructor() {
    super('Unauthorized')
    this.name = 'UnauthorizedError'
  }
}

/** Returns the admin's GitHub login, or throws UnauthorizedError. */
export async function requireAdmin(): Promise<string> {
  const allowed = process.env.ADMIN_GITHUB_LOGIN?.toLowerCase().trim()
  if (!allowed) throw new UnauthorizedError()

  const session = await auth()
  const login = (session?.user as { login?: string } | undefined)?.login?.toLowerCase()

  if (!login || login !== allowed) throw new UnauthorizedError()
  return login
}
