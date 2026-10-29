export type Toast = {
  id: string
  message: string
  count: number
}

const EMPTY: Toast[] = []

let toasts: Toast[] = EMPTY
const listeners = new Set<() => void>()

const emit = () => listeners.forEach(listener => listener())

export const subscribeToasts = (listener: () => void) => {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

// Must stay referentially stable between writes, or useSyncExternalStore loops.
export const getToasts = () => toasts

export const getServerToasts = () => EMPTY

export const showErrorToast = (message: string, id: string = message) => {
  toasts = toasts.some(toast => toast.id === id)
    ? toasts.map(toast =>
        toast.id === id ? { ...toast, count: toast.count + 1 } : toast
      )
    : [...toasts, { id, message, count: 1 }]

  emit()
}

export const dismissToast = (id: string) => {
  const next = toasts.filter(toast => toast.id !== id)
  if (next.length === toasts.length) return

  toasts = next.length === 0 ? EMPTY : next
  emit()
}

export const dismissAllToasts = () => {
  if (toasts.length === 0) return

  toasts = EMPTY
  emit()
}
