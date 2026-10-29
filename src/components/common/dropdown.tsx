'use client'

import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions
} from '@headlessui/react'
import { useCallback, useMemo } from 'react'
import { FaCheck, FaChevronDown } from 'react-icons/fa'
import type { MouseEventHandler, ReactNode } from 'react'

const sizeStyles = {
  small: 'px-2 py-1 text-sm',
  medium: 'px-4 py-2 text-base',
  large: 'px-6 py-3 text-lg'
}

export type DropdownOptionConfig = {
  /** The unique identifier for the option. Required. */
  id: string
  /**
   * (Optional) The text to display for the option.
   * Used for matching with autocomplete and typeahead. If omitted, search and
   * typeahead will match against the id.
   */
  text?: string
  /** Callback for when the option is clicked. Mouse only; `preventDefault()` cancels selection. */
  onClick?: MouseEventHandler<HTMLDivElement>
  /** Allows customizing the text display with a jsx node */
  jsx?: ReactNode
  /** Whether the option is hidden */
  hidden?: boolean
  /** Whether the option should be disabled for interaction */
  disabled?: boolean
}

type DropdownProps<T> = {
  options: T[]
  /** `null` is the empty state. Never `undefined` — Listbox would go uncontrolled. */
  value: T | null
  onChange: (option: T) => void
  /** Hoist or `useCallback` this; an inline arrow defeats the memo. Ids must be unique. */
  optionToConfig: (option: T) => DropdownOptionConfig
  placeholder?: string
  disabled?: boolean
  size?: 'small' | 'medium' | 'large'
  className?: string
  /** No visible label, so name the control for screen readers. */
  ariaLabel?: string
}

// Trailing comma: a bare `<T>` parses as JSX in a .tsx file.
const Dropdown = <T,>({
  options,
  value,
  onChange,
  optionToConfig,
  placeholder = 'Select...',
  disabled = false,
  size = 'medium',
  className = '',
  ariaLabel
}: DropdownProps<T>) => {
  // Index-aligned with `options`; hidden rows are dropped after, not here.
  const configs = useMemo(
    () => options.map(option => optionToConfig(option)),
    [options, optionToConfig]
  )

  const visibleConfigs = useMemo(
    () => configs.filter(config => !config.hidden),
    [configs]
  )

  const selectedConfig = value === null ? null : optionToConfig(value)

  const handleChange = useCallback(
    (id: string | null) => {
      if (id === null) return
      const index = configs.findIndex(config => config.id === id)
      if (index !== -1) onChange(options[index])
    },
    [configs, onChange, options]
  )

  return (
    <Listbox
      as="div"
      value={selectedConfig === null ? null : selectedConfig.id}
      onChange={handleChange}
      disabled={disabled}
      className={className}
    >
      <ListboxButton
        aria-label={ariaLabel}
        className={`group flex w-full items-center justify-between gap-2 rounded border border-border-strong bg-surface text-left text-foreground transition duration-200 focus:outline-none data-[open]:border-primary data-[focus]:border-primary data-[focus]:ring-1 data-[focus]:ring-primary data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 ${sizeStyles[size]}`}
      >
        {selectedConfig === null ? (
          <span className="min-w-0 flex-1 truncate text-faint">
            {placeholder}
          </span>
        ) : (
          <span className="min-w-0 flex-1 truncate">
            {selectedConfig.text ?? selectedConfig.id}
          </span>
        )}
        <FaChevronDown
          className="h-3 w-3 shrink-0 text-muted transition duration-200 group-data-[open]:rotate-180"
          aria-hidden
        />
      </ListboxButton>

      {/* `anchor` portals the panel to the body, so `w-full` would measure the
        body; Headless UI publishes the trigger width as `--button-width`. */}
      <ListboxOptions
        anchor="bottom start"
        className="z-50 max-h-60 w-[var(--button-width)] overflow-y-auto rounded-md bg-surface py-1 shadow-lg ring-1 ring-white/10 focus:outline-none [--anchor-gap:0.25rem]"
      >
        {visibleConfigs.length === 0 && (
          <div className="px-4 py-2 text-sm text-faint">No options</div>
        )}
        {/* Typeahead reads `aria-label` before rendered text, so `jsx` rows stay searchable. */}
        {visibleConfigs.map(config => (
          // A full-bleed green row is punishing on dark; the check icon marks
          // selection instead.
          <ListboxOption
            key={config.id}
            value={config.id}
            disabled={config.disabled}
            onClick={config.onClick}
            aria-label={config.text ?? config.id}
            className={`group flex w-full cursor-pointer items-center justify-between gap-2 text-left text-body transition duration-200 data-[focus]:bg-surface-hover data-[focus]:text-foreground data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 ${sizeStyles[size]}`}
          >
            <span className="min-w-0 flex-1 truncate">
              {config.jsx ?? config.text ?? config.id}
            </span>
            <FaCheck
              className="invisible h-3 w-3 shrink-0 text-primary group-data-[selected]:visible"
              aria-hidden
            />
          </ListboxOption>
        ))}
      </ListboxOptions>
    </Listbox>
  )
}

export default Dropdown
