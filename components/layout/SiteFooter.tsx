/**
 * SiteFooter — the epilogue, and the hidden door to the admin.
 *
 * Two ways in, neither visible or linked anywhere:
 *   1. Triple-click (or triple-tap) the FK seal.
 *   2. Type  d o j o  anywhere on the page (not inside a text field).
 *
 * This is convenience, NOT security. Anyone who finds /admin still meets the
 * GitHub sign-in, and only ADMIN_GITHUB_LOGIN gets past it (auth.ts, proxy.ts,
 * the (protected) layout and requireAdmin() on every write).
 */

'use client'

import { useEffect } from 'react'
import { Github, Linkedin, Mail } from 'lucide-react'
import { SITE_CONFIG } from '@/lib/constants'

const SECRET = 'dojo'

function openAdmin() {
  window.location.assign('/admin')
}

export function SiteFooter() {
  useEffect(() => {
    let typed = ''
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      if (e.key.length !== 1) return
      typed = (typed + e.key.toLowerCase()).slice(-SECRET.length)
      if (typed === SECRET) openAdmin()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <footer className="relative border-t border-sumi/10 bg-paper-sunk/60">
      <div className="container flex flex-col items-center gap-5 py-10 text-center sm:flex-row sm:justify-between sm:text-left">
        <div className="flex items-center gap-3">
          <span
            onClick={(e) => {
              if (e.detail === 3) openAdmin()
            }}
            className="hanko-seal h-9 w-9 cursor-default select-none font-mono text-xs font-black"
            aria-hidden="true"
          >
            FK
          </span>
          <div>
            <p className="text-sm font-semibold text-sumi">{SITE_CONFIG.name}</p>
            <p className="text-xs text-muted">
              The end — thanks for walking the path. © {new Date().getFullYear()}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={SITE_CONFIG.links.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-vermillion/10 hover:text-vermillion"
          >
            <Github className="h-5 w-5" />
          </a>
          <a
            href={SITE_CONFIG.links.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="LinkedIn"
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-vermillion/10 hover:text-vermillion"
          >
            <Linkedin className="h-5 w-5" />
          </a>
          <a
            href={`mailto:${SITE_CONFIG.contact.email}`}
            aria-label="Email"
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-vermillion/10 hover:text-vermillion"
          >
            <Mail className="h-5 w-5" />
          </a>
        </div>
      </div>
    </footer>
  )
}
