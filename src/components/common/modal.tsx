'use client'

import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle
} from '@headlessui/react'
import { FaTimes } from 'react-icons/fa'
import type { ReactNode } from 'react'

const panelSizeStyles = {
  small: 'max-w-sm',
  medium: 'max-w-lg',
  large: 'max-w-2xl',
  xlarge: 'max-w-4xl'
}

type ModalProps = {
  /** Must be a real boolean — Dialog throws on `undefined`. */
  open: boolean
  /** Fired by the close button, the backdrop and Escape alike. */
  onClose: () => void
  children: ReactNode
  size?: 'small' | 'medium' | 'large' | 'xlarge'
  showCloseButton?: boolean
  /**
   * Accessible name for modals that render no `<Modal.Title>`. With neither,
   * the dialog has no accessible name and screen readers announce nothing.
   */
  ariaLabel?: string
  /** Applied to the panel, for per-use width or padding overrides. */
  className?: string
}

/** Title, Body and Footer take the same two props. */
type ModalSectionProps = {
  children: ReactNode
  className?: string
}

const Modal = ({
  open,
  onClose,
  children,
  size = 'medium',
  showCloseButton = true,
  ariaLabel,
  className = ''
}: ModalProps) => {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-label={ariaLabel}
      className="relative z-50"
    >
      <DialogBackdrop className="fixed inset-0 bg-black/70" />

      <div className="fixed inset-0 flex items-center justify-center overflow-y-auto p-4">
        {/* `flex-col` + a capped height is what lets Body scroll on its own
          while Title and Footer stay pinned. Don't let a caller's className
          undo it. */}
        <DialogPanel
          className={`relative flex max-h-[calc(100vh-2rem)] w-full flex-col rounded-md bg-surface shadow-lg ring-1 ring-white/10 focus:outline-none ${panelSizeStyles[size]} ${className}`}
        >
          {showCloseButton && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="absolute right-3 top-3 rounded p-1 text-muted transition duration-200 hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <FaTimes className="h-4 w-4" aria-hidden />
            </button>
          )}
          {children}
        </DialogPanel>
      </div>
    </Dialog>
  )
}

// DialogTitle renders an <h2> and registers its id as the dialog's
// aria-labelledby. Styling it directly keeps both. `pr-12` keeps the heading
// clear of the close button.
const ModalTitle = ({ children, className = '' }: ModalSectionProps) => {
  return (
    <DialogTitle
      className={`px-5 pb-3 pr-12 pt-5 text-lg font-semibold text-foreground ${className}`}
    >
      {children}
      <hr className="mt-6 -ml-5 -mr-12" />
    </DialogTitle>
  )
}

const ModalBody = ({ children, className = '' }: ModalSectionProps) => {
  return (
    <div className={`flex-1 overflow-y-auto px-5 py-4 text-body ${className}`}>
      {children}
    </div>
  )
}

const ModalFooter = ({ children, className = '' }: ModalSectionProps) => {
  return (
    <div
      className={`flex justify-end gap-2 border-t border-border px-5 py-4 ${className}`}
    >
      {children}
    </div>
  )
}

Modal.Title = ModalTitle
Modal.Body = ModalBody
Modal.Footer = ModalFooter

export default Modal
