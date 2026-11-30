'use client'

/**
 * Renders the public site's chrome (header, paper atmosphere, brush cursor,
 * ink ripple) everywhere EXCEPT /admin. The admin has its own header, and
 * the decorative layers only get in the way of editing.
 */

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

export function PublicChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  if (pathname?.startsWith('/admin')) return null
  return <>{children}</>
}
