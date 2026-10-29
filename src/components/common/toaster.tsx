'use client'

import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { FaExclamationCircle, FaTimes } from 'react-icons/fa'
import {
  dismissAllToasts,
  dismissToast,
  getServerToasts,
  getToasts,
  subscribeToasts
} from './toast-store'
import type { Toast } from './toast-store'

const ToastItem = ({ toast }: { toast: Toast }) => {
  const handleDismiss = useCallback(() => dismissToast(toast.id), [toast.id])

  return (
    <div
      role="alert"
      className="pointer-events-auto flex animate-toast-in items-start gap-3 rounded-md bg-danger p-4 text-background shadow-xl motion-reduce:animate-none"
    >
      <FaExclamationCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />

      <p className="flex-1 text-base font-medium">{toast.message}</p>

      {toast.count > 1 && (
        <span className="shrink-0 rounded bg-background/20 px-1.5 py-0.5 text-sm tabular-nums text-background">
          &times;{toast.count}
        </span>
      )}

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss notification"
        className="shrink-0 rounded p-1 text-background/70 transition duration-200 hover:text-background focus:outline-none focus-visible:ring-2 focus-visible:ring-background"
      >
        <FaTimes className="h-4 w-4" aria-hidden />
      </button>
    </div>
  )
}

const Toaster = () => {
  const toasts = useSyncExternalStore(
    subscribeToasts,
    getToasts,
    getServerToasts
  )

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      // An open dialog owns Escape; closing a modal shouldn't also eat a toast.
      if (document.querySelector('[role="dialog"]')) return

      const current = getToasts()
      if (current.length === 0) return

      dismissToast(current[current.length - 1].id)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="assertive"
      className="pointer-events-none fixed top-20 right-4 z-[60] flex w-full max-w-md flex-col gap-2"
    >
      {toasts.map(toast => (
        <ToastItem key={toast.id} toast={toast} />
      ))}

      {toasts.length > 1 && (
        <button
          type="button"
          onClick={dismissAllToasts}
          className="pointer-events-auto self-end rounded px-2 py-1 text-xs text-muted underline underline-offset-2 transition duration-200 hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Dismiss all
        </button>
      )}
    </div>
  )
}

export default Toaster
