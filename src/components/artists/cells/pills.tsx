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
          className="whitespace-nowrap rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700"
        >
          {value}
        </span>
      ))}
      {extra > 0 && <span className="text-xs text-gray-400">+{extra}</span>}
    </span>
  )
}
