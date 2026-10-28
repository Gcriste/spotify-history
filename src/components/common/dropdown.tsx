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

const BUTTON_CLASS =
  'group flex w-full items-center justify-between gap-2 rounded border border-border-strong bg-surface text-left text-foreground transition duration-200 focus:outline-none data-[open]:border-primary data-[focus]:border-primary data-[focus]:ring-1 data-[focus]:ring-primary data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50'
const TRIGGER_TEXT_CLASS = 'min-w-0 flex-1 truncate'
const PLACEHOLDER_CLASS = 'min-w-0 flex-1 truncate text-faint'
const CHEVRON_CLASS =
  'h-3 w-3 shrink-0 text-muted transition duration-200 group-data-[open]:rotate-180'
// `anchor` portals the panel to the body, so `w-full` would measure the body;
// Headless UI publishes the trigger width as `--button-width`.
const OPTIONS_CLASS =
  'z-50 max-h-60 w-[var(--button-width)] overflow-y-auto rounded-md bg-surface py-1 shadow-lg ring-1 ring-white/10 focus:outline-none [--anchor-gap:0.25rem]'
// A full-bleed green row is punishing on dark; the check icon marks selection.
const OPTION_CLASS =
  'group flex w-full cursor-pointer items-center justify-between gap-2 text-left text-body transition duration-200 data-[focus]:bg-surface-hover data-[focus]:text-foreground data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50'
const OPTION_TEXT_CLASS = 'min-w-0 flex-1 truncate'
const CHECK_CLASS =
  'invisible h-3 w-3 shrink-0 text-primary group-data-[selected]:visible'
const EMPTY_CLASS = 'px-4 py-2 text-sm text-faint'

const NO_OPTIONS = <div className={EMPTY_CLASS}>No options</div>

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
        className={`${BUTTON_CLASS} ${sizeStyles[size]}`}
      >
        {selectedConfig === null ? (
          <span className={PLACEHOLDER_CLASS}>{placeholder}</span>
        ) : (
          <span className={TRIGGER_TEXT_CLASS}>
            {selectedConfig.text ?? selectedConfig.id}
          </span>
        )}
        <FaChevronDown className={CHEVRON_CLASS} aria-hidden />
      </ListboxButton>

      <ListboxOptions anchor="bottom start" className={OPTIONS_CLASS}>
        {visibleConfigs.length === 0 && NO_OPTIONS}
        {/* Typeahead reads `aria-label` before rendered text, so `jsx` rows stay searchable. */}
        {visibleConfigs.map(config => (
          <ListboxOption
            key={config.id}
            value={config.id}
            disabled={config.disabled}
            onClick={config.onClick}
            aria-label={config.text ?? config.id}
            className={`${OPTION_CLASS} ${sizeStyles[size]}`}
          >
            <span className={OPTION_TEXT_CLASS}>
              {config.jsx ?? config.text ?? config.id}
            </span>
            <FaCheck className={CHECK_CLASS} aria-hidden />
          </ListboxOption>
        ))}
      </ListboxOptions>
    </Listbox>
  )
}

export default Dropdown
