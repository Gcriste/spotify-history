import type { InputHTMLAttributes } from 'react'
import { forwardRef } from 'react'
import Text from './text'

type FormFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  error?: string
}

/** Exported so hand-rolled inputs (the login form) match these without a copy. */
export const INPUT_CLASS =
  'w-full p-2 border border-border-strong rounded focus:outline-none focus:border-primary'

const FormField = forwardRef<HTMLInputElement, FormFieldProps>(
  ({ label, error, id, className = '', ...rest }, ref) => {
    const inputId = id ?? rest.name

    return (
      <div className={className}>
        <label htmlFor={inputId} className="block mb-1">
          <Text size="small">{label}</Text>
        </label>
        <input id={inputId} ref={ref} className={INPUT_CLASS} {...rest} />
        {error && <Text variant="error">{error}</Text>}
      </div>
    )
  }
)

FormField.displayName = 'FormField'

export default FormField
