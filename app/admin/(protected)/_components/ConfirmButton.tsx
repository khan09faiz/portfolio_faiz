'use client'

/**
 * A submit button that asks first. Used for anything destructive (delete,
 * clear uploads) — the form only submits if the owner confirms.
 */

import type { ReactNode } from 'react'

export function ConfirmButton({
  message,
  children,
  className,
  title,
}: {
  message: string
  children: ReactNode
  className?: string
  title?: string
}) {
  return (
    <button
      type="submit"
      title={title}
      className={className}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault()
      }}
    >
      {children}
    </button>
  )
}
