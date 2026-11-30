/**
 * ResumePicker — "Download resume" opens this: pick the kind of role, see that
 * role's resume, download it.
 *
 * Desktop: roles down the left, the selected PDF displayed on the right (an
 * inline <iframe> of /resume/<role>), with Download / Open buttons.
 * Phones: many mobile browsers will not render a PDF inside a page, so each
 * role is a card with "View" (new tab) and "Download" instead.
 *
 * Opened by a window event ('open-resumes') so the hero button, the command
 * palette and anything else can open it without sharing state. When no role
 * has a file yet, the event falls straight through to the general /resume.
 * Portalled to <body> (sections use transforms during their reveal).
 */

'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Download, ExternalLink, FileText, X } from 'lucide-react'
import type { PublicResumeRole } from '@/lib/resume'
import { useMediaQuery } from '@/lib/hooks/useMediaQuery'

export function openResumes() {
  window.dispatchEvent(new Event('open-resumes'))
}

function downloadGeneral() {
  const a = document.createElement('a')
  a.href = '/resume?download=1'
  a.click()
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export function ResumePicker({ roles }: { roles: PublicResumeRole[] }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(roles[0]?.slug ?? '')
  const [mounted, setMounted] = useState(false)
  const wide = useMediaQuery('(min-width: 768px)')

  useEffect(() => {
    const t = window.setTimeout(() => setMounted(true), 0)
    const onOpen = () => {
      if (roles.length === 0) downloadGeneral()
      else setOpen(true)
    }
    window.addEventListener('open-resumes', onOpen)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('open-resumes', onOpen)
    }
  }, [roles.length])

  useEffect(() => {
    if (!open) return
    window.__lenis?.stop()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      window.__lenis?.start()
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!mounted) return null
  const current = roles.find((r) => r.slug === active) ?? roles[0]

  return createPortal(
    <AnimatePresence>
      {open && current && (
        <motion.div
          key="resumes"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-sumi/45 p-3 backdrop-blur-[2px] sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Choose a resume"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="flex max-h-full w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-sumi/10 bg-paper-raised shadow-2xl md:h-[88vh]"
          >
            <div className="flex items-center gap-3 border-b border-sumi/10 px-5 py-3">
              <span className="hanko-seal h-7 w-7 font-mono text-[10px] font-black">FK</span>
              <div className="min-w-0">
                <p className="font-bold text-sumi">Pick the resume for your role</p>
                <p className="text-xs text-muted">Each version is tailored — same person, different emphasis.</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="ml-auto rounded-lg p-2 text-muted hover:bg-sumi/5 hover:text-vermillion"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {wide ? (
              <div className="grid min-h-0 flex-1 grid-cols-[17rem_1fr]">
                {/* Roles */}
                <ul data-lenis-prevent role="tablist" aria-orientation="vertical" className="space-y-1.5 overflow-y-auto border-r border-sumi/10 p-3">
                  {roles.map((r) => {
                    const on = r.slug === current.slug
                    return (
                      <li key={r.slug}>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={on}
                          onClick={() => setActive(r.slug)}
                          className={`w-full rounded-xl border px-3.5 py-3 text-left transition-colors ${
                            on ? 'border-vermillion bg-vermillion text-paper' : 'border-sumi/10 bg-paper hover:border-sumi/30'
                          }`}
                        >
                          <span className="block text-sm font-bold">{r.label}</span>
                          {r.blurb && (
                            <span className={`mt-0.5 block text-xs leading-snug ${on ? 'text-paper/85' : 'text-muted'}`}>{r.blurb}</span>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>

                {/* Viewer */}
                <div className="flex min-h-0 flex-col">
                  <div className="flex flex-wrap items-center gap-2 border-b border-sumi/10 px-4 py-2.5">
                    <FileText className="h-4 w-4 text-vermillion" />
                    <p className="text-sm font-semibold text-sumi">{current.label}</p>
                    <p className="text-xs text-muted">· updated {fmt(current.updatedAt)}</p>
                    <div className="ml-auto flex gap-2">
                      <a
                        href={`/resume/${current.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-sumi/15 px-3 py-1.5 text-xs font-semibold text-sumi hover:border-vermillion hover:text-vermillion"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Open
                      </a>
                      <a
                        href={`/resume/${current.slug}?download=1`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sumi px-3 py-1.5 text-xs font-semibold text-paper hover:bg-vermillion"
                      >
                        <Download className="h-3.5 w-3.5" /> Download PDF
                      </a>
                    </div>
                  </div>
                  <iframe
                    key={current.slug}
                    title={`${current.label} resume`}
                    src={`/resume/${current.slug}#view=FitH&toolbar=0&navpanes=0`}
                    className="min-h-0 w-full flex-1 bg-paper-sunk"
                  />
                </div>
              </div>
            ) : (
              <ul data-lenis-prevent className="space-y-2 overflow-y-auto p-3">
                {roles.map((r) => (
                  <li key={r.slug} className="rounded-xl border border-sumi/10 bg-paper p-3.5">
                    <p className="font-bold text-sumi">{r.label}</p>
                    {r.blurb && <p className="mt-0.5 text-xs text-muted">{r.blurb}</p>}
                    <div className="mt-3 flex gap-2">
                      <a
                        href={`/resume/${r.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-sumi/15 py-2 text-sm font-semibold text-sumi"
                      >
                        <ExternalLink className="h-4 w-4" /> View
                      </a>
                      <a
                        href={`/resume/${r.slug}?download=1`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sumi py-2 text-sm font-semibold text-paper"
                      >
                        <Download className="h-4 w-4" /> Download
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
