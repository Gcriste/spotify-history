'use client'

import { Radio, RadioGroup } from '@headlessui/react'
import { useCallback, useMemo } from 'react'
import type { ReactNode } from 'react'

const sizeStyles = {
  small: 'px-2 py-1 text-sm',
  medium: 'px-4 py-2 text-base',
  large: 'px-6 py-3 text-lg'
}

export type ToggleGroupOptionConfig = {
  /** The unique identifier for the segment. Required. */
  id: string
  /**
   * (Optional) The text to display for the segment, and its accessible name.
   * If omitted, both fall back to the id.
   */
  text?: string
  /** Allows customizing the label with a jsx node. Pair icon-only ones with `text`. */
  jsx?: ReactNode
  /** Whether the segment is dropped from the track */
  hidden?: boolean
  /** Whether the segment should be disabled for interaction. Arrow keys skip it. */
  disabled?: boolean
}

type ToggleGroupProps<T> = {
  options: T[]
  /** Always set — RadioGroup goes uncontrolled on `undefined`. */
  value: T
  onChange: (option: T) => void
  /** Hoist or `useCallback` this; an inline arrow defeats the memo. Ids must be unique. */
  optionToConfig: (option: T) => ToggleGroupOptionConfig
  /** Segments split the track evenly instead of hugging their labels. */
  fullWidth?: boolean
  disabled?: boolean
  size?: 'small' | 'medium' | 'large'
  className?: string
  /** No visible label, so name the control for screen readers. */
  ariaLabel?: string
}

// Trailing comma: a bare `<T>` parses as JSX in a .tsx file.
const ToggleGroup = <T,>({
  options,
  value,
  onChange,
  optionToConfig,
  fullWidth = false,
  disabled = false,
  size = 'medium',
  className = '',
  ariaLabel
}: ToggleGroupProps<T>) => {
  // Index-aligned with `options`; hidden segments are dropped after, not here.
  const configs = useMemo(
    () => options.map(option => optionToConfig(option)),
    [options, optionToConfig]
  )

  const visibleConfigs = useMemo(
    () => configs.filter(config => !config.hidden),
    [configs]
  )

  const selectedId = optionToConfig(value).id

  const handleChange = useCallback(
    (id: string) => {
      const index = configs.findIndex(config => config.id === id)
      if (index !== -1) onChange(options[index])
    },
    [configs, onChange, options]
  )

  // An empty track is a bordered 1px sliver. Render nothing instead.
  if (visibleConfigs.length === 0) return null

  const trackWidth = fullWidth ? 'flex w-full' : 'inline-flex'
  const segmentWidth = fullWidth ? 'flex-1' : 'shrink-0'

  // `border-l` per segment rather than `divide-x` on the track: `divide-x` wins
  // on specificity, so a checked segment could never recolor the hairline inside
  // its own fill. `ring-inset` because the track's `overflow-hidden` clips an
  // outset one.
  const segmentBase = `inline-flex cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap border-l border-border-strong font-medium transition duration-200 first:border-l-0 focus:outline-none data-[focus]:ring-2 data-[focus]:ring-inset data-[focus]:ring-primary data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 ${segmentWidth} ${sizeStyles[size]}`

  return (
    // `overflow-hidden` clips the end segments' fill to the corners; it also
    // drops an inline box's baseline to its bottom edge, which `align-middle` undoes.
    <RadioGroup
      value={selectedId}
      onChange={handleChange}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`overflow-hidden rounded border border-border-strong bg-surface align-middle ${trackWidth} ${className}`}
    >
      {/* Arrow keys, wrap-around, roving tabindex and skipping disabled segments
          all come from RadioGroup. The checked styles are picked here rather than
          with `data-[checked]:`, which would race `data-[hover]:` in the cascade.
          Dark text on the bright fill: white on `primary` is only 2.6:1. */}
      {visibleConfigs.map(config => (
        <Radio
          key={config.id}
          value={config.id}
          disabled={config.disabled}
          aria-label={config.text ?? config.id}
          className={`${segmentBase} ${
            config.id === selectedId
              ? 'border-primary bg-primary text-background data-[hover]:bg-accent'
              : 'text-muted data-[hover]:bg-surface-hover data-[hover]:text-foreground'
          }`}
        >
          {config.jsx ?? config.text ?? config.id}
        </Radio>
      ))}
    </RadioGroup>
  )
}

export default ToggleGroup
