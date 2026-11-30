/**
 * CommandPalette — ⌘K / Ctrl+K / "/" from anywhere.
 *
 * A keyboard-first way through the portfolio: jump to a chapter, open any
 * project's case study, download the resume, copy the email, open profiles.
 * A floating "⌘K" chip advertises it so mouse users find it too.
 *
 * Portalled to <body> (sections use transforms/clip-path during their reveal,
 * which would otherwise trap a fixed overlay — AGENTS.md §5).
 */

'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  Command,
  Copy,
  Download,
  FolderOpen,
  Github,
  Lamp,
  Linkedin,
  MessageSquare,
  Search,
  Swords,
} from 'lucide-react'
import { toggleLantern } from './LanternMode'
import type { Project } from '@/lib/types'
import { SITE_CONFIG } from '@/lib/constants'
import { scrollToId } from '@/lib/scroll'
import { CHAPTERS, chapterNumber } from './ChapterRail'

interface Action {
  id: string
  group: 'Chapters' | 'Projects' | 'Actions'
  label: string
  hint?: string
  icon: React.ReactNode
  run: () => void
}

export function CommandPalette({ projects }: { projects: Project[] }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const t = window.setTimeout(() => setMounted(true), 0)
    return () => window.clearTimeout(t)
  }, [])

  const actions = useMemo<Action[]>(() => {
    const flash = (msg: string) => {
      setToast(msg)
      window.setTimeout(() => setToast(null), 1800)
    }
    return [
      ...CHAPTERS.map((c, i) => ({
        id: `ch-${c.id}`,
        group: 'Chapters' as const,
        label: c.label,
        hint: chapterNumber(i),
        icon: <ArrowRight className="h-4 w-4" />,
        run: () => scrollToId(c.id),
      })),
      ...projects.map((p) => ({
        id: `pr-${p.id}`,
        group: 'Projects' as const,
        label: p.title,
        hint: p.category,
        icon: <FolderOpen className="h-4 w-4" />,
        run: () => {
          scrollToId('projects')
          window.setTimeout(() => window.dispatchEvent(new CustomEvent('open-project', { detail: p.id })), 700)
        },
      })),
      {
        id: 'lantern',
        group: 'Actions',
        label: 'Toggle lantern mode',
        hint: 'L',
        icon: <Lamp className="h-4 w-4" />,
        run: () => toggleLantern(),
      },
      {
        id: 'ask',
        group: 'Actions',
        label: 'Ask my résumé a question',
        hint: 'chat',
        icon: <MessageSquare className="h-4 w-4" />,
        run: () => window.dispatchEvent(new Event('focus-ask')),
      },
      {
        id: 'dojo',
        group: 'Actions',
        label: 'Play Bug Slayer',
        hint: '06',
        icon: <Swords className="h-4 w-4" />,
        run: () => scrollToId('dojo'),
      },
      {
        id: 'resume',
        group: 'Actions',
        label: 'Download resume',
        hint: 'PDF',
        icon: <Download className="h-4 w-4" />,
        run: () => {
          const a = document.createElement('a')
          a.href = '/resume'
          a.download = 'Mohammad_Faiz_Khan_Resume.pdf'
          a.click()
        },
      },
      {
        id: 'email',
        group: 'Actions',
        label: 'Copy email address',
        hint: SITE_CONFIG.contact.email,
        icon: <Copy className="h-4 w-4" />,
        run: () => {
          navigator.clipboard?.writeText(SITE_CONFIG.contact.email).then(
            () => flash('Email copied'),
            () => flash(SITE_CONFIG.contact.email)
          )
        },
      },
      {
        id: 'github',
        group: 'Actions',
        label: 'Open GitHub',
        icon: <Github className="h-4 w-4" />,
        run: () => window.open(SITE_CONFIG.links.github, '_blank', 'noopener'),
      },
      {
        id: 'linkedin',
        group: 'Actions',
        label: 'Open LinkedIn',
        icon: <Linkedin className="h-4 w-4" />,
        run: () => window.open(SITE_CONFIG.links.linkedin, '_blank', 'noopener'),
      },
    ]
  }, [projects])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return actions
    return actions.filter((a) => `${a.label} ${a.hint ?? ''} ${a.group}`.toLowerCase().includes(q))
  }, [actions, query])

  // Global shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((o) => !o)
      } else if (e.key === '/' && !typing && !open) {
        e.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Pause smooth scrolling and focus the field while open.
  useEffect(() => {
    if (!open) return
    window.__lenis?.stop()
    const t = window.setTimeout(() => input.current?.focus(), 30)
    return () => {
      window.clearTimeout(t)
      window.__lenis?.start()
    }
  }, [open])

  const close = () => {
    setOpen(false)
    setQuery('')
    setCursor(0)
  }

  const runAt = (i: number) => {
    const a = results[i]
    if (!a) return
    close()
    // Let the overlay leave before moving the page.
    window.setTimeout(a.run, 120)
  }

  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') close()
    else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setCursor((c) => Math.min(results.length - 1, c + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setCursor((c) => Math.max(0, c - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      runAt(cursor)
    }
  }

  if (!mounted) return null

  let lastGroup = ''

  return createPortal(
    <>
      {/* Floating hint chip */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="press-ink fixed bottom-5 left-5 z-40 hidden items-center gap-2 rounded-full border border-sumi/15 bg-paper-raised/90 px-3.5 py-2 font-mono text-xs font-semibold text-sumi shadow-lg backdrop-blur transition-colors hover:border-vermillion hover:text-vermillion md:inline-flex"
      >
        <Command className="h-3.5 w-3.5" />
        <span>Quick jump</span>
        <kbd className="rounded bg-sumi/10 px-1.5 py-0.5 text-[10px]">Ctrl K</kbd>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            key="palette"
            className="fixed inset-0 z-[90] flex items-start justify-center bg-sumi/40 px-4 pt-[14vh] backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => e.target === e.currentTarget && close()}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Quick jump"
              initial={{ opacity: 0, y: -16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="w-full max-w-xl overflow-hidden rounded-2xl border border-sumi/15 bg-paper-raised shadow-2xl"
              onKeyDown={onListKey}
            >
              <div className="flex items-center gap-3 border-b border-sumi/10 px-4">
                <Search className="h-4 w-4 text-muted" />
                <input
                  ref={input}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setCursor(0)
                  }}
                  placeholder="Jump to a chapter, open a project, copy my email…"
                  className="h-14 flex-1 bg-transparent text-sm text-sumi placeholder:text-muted"
                  // The open dialog already signals focus; the global
                  // focus-visible ring would box the field a second time.
                  style={{ outline: 'none', boxShadow: 'none' }}
                  aria-label="Search"
                />
                <kbd className="rounded bg-sumi/10 px-1.5 py-0.5 font-mono text-[10px] text-muted">Esc</kbd>
              </div>

              <ul data-lenis-prevent className="max-h-[52vh] overflow-y-auto p-2" role="listbox">
                {results.length === 0 && (
                  <li className="px-3 py-8 text-center text-sm text-muted">Nothing matches “{query}”.</li>
                )}
                {results.map((a, i) => {
                  const header = a.group !== lastGroup
                  lastGroup = a.group
                  const on = i === cursor
                  return (
                    <li key={a.id}>
                      {header && (
                        <p className="px-3 pb-1 pt-3 font-mono text-[10px] font-semibold uppercase tracking-[0.25em] text-muted">
                          {a.group}
                        </p>
                      )}
                      <button
                        type="button"
                        role="option"
                        aria-selected={on}
                        onMouseEnter={() => setCursor(i)}
                        onClick={() => runAt(i)}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                          on ? 'bg-vermillion text-paper' : 'text-sumi'
                        }`}
                      >
                        <span className={on ? 'text-paper' : 'text-muted'}>{a.icon}</span>
                        <span className="flex-1 truncate font-medium">{a.label}</span>
                        {a.hint && (
                          <span className={`truncate font-mono text-[11px] ${on ? 'text-paper/80' : 'text-muted'}`}>
                            {a.hint}
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>

              <div className="flex items-center gap-4 border-t border-sumi/10 px-4 py-2 font-mono text-[10px] text-muted">
                <span>↑↓ move</span>
                <span>↵ open</span>
                <span className="ml-auto">type / anywhere to open</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed inset-x-0 bottom-5 z-[95] mx-auto w-max rounded-full bg-sumi px-4 py-2 text-sm font-semibold text-paper shadow-lg"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body
  )
}
