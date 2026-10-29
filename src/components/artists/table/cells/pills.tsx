import { EMPTY } from './shared'

export const Pills = ({
  values,
  extra
}: {
  values: string[]
  extra: number
}) => {
  if (!values.length) return EMPTY

  return (
    <span className="flex flex-wrap items-center gap-1">
      {values.map(value => (
        <span
          key={value}
          className="whitespace-nowrap rounded-full bg-surface-hover px-2 py-0.5 text-xs text-body"
        >
          {value}
        </span>
      ))}
      {extra > 0 && <span className="text-xs text-faint">+{extra}</span>}
    </span>
  )
}
