'use client'

import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle
} from '@headlessui/react'
import { FaTimes } from 'react-icons/fa'
import type { ReactNode } from 'react'

// Module scope: plain strings, so no new prop identity on each render.
const BACKDROP_CLASS = 'fixed inset-0 bg-black/40'
const VIEWPORT_CLASS =
  'fixed inset-0 flex items-center justify-center overflow-y-auto p-4'
// `flex-col` + a capped height is what lets Body scroll on its own while
// Title and Footer stay pinned. Don't let a caller's className undo it.
const PANEL_CLASS =
  'relative flex max-h-[calc(100vh-2rem)] w-full flex-col rounded-md bg-white shadow-lg ring-1 ring-black/5 focus:outline-none'
const CLOSE_BUTTON_CLASS =
  'absolute right-3 top-3 rounded p-1 text-gray-500 transition duration-200 hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-primary'
// `pr-12` keeps the heading clear of the close button.
const TITLE_CLASS = 'px-5 pb-3 pr-12 pt-5 text-lg font-semibold text-gray-800'
const BODY_CLASS = 'flex-1 overflow-y-auto px-5 py-4 text-gray-600'
const FOOTER_CLASS = 'flex justify-end gap-2 border-t border-gray-200 px-5 py-4'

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

type ModalTitleProps = {
  children: ReactNode
  className?: string
}

type ModalBodyProps = {
  children: ReactNode
  className?: string
}

type ModalFooterProps = {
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
      <DialogBackdrop className={BACKDROP_CLASS} />

      <div className={VIEWPORT_CLASS}>
        <DialogPanel
          className={`${PANEL_CLASS} ${panelSizeStyles[size]} ${className}`}
        >
          {showCloseButton && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className={CLOSE_BUTTON_CLASS}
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
// aria-labelledby. Styling it directly keeps both.
const ModalTitle = ({ children, className = '' }: ModalTitleProps) => {
  return (
    <DialogTitle className={`${TITLE_CLASS} ${className}`}>
      {children}
    </DialogTitle>
  )
}

const ModalBody = ({ children, className = '' }: ModalBodyProps) => {
  return <div className={`${BODY_CLASS} ${className}`}>{children}</div>
}

const ModalFooter = ({ children, className = '' }: ModalFooterProps) => {
  return <div className={`${FOOTER_CLASS} ${className}`}>{children}</div>
}

Modal.Title = ModalTitle
Modal.Body = ModalBody
Modal.Footer = ModalFooter

export default Modal
