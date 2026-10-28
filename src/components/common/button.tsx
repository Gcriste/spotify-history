import type { ButtonHTMLAttributes } from 'react'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  onClick?: () => void
  children: React.ReactNode
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost'
  size?: 'small' | 'medium' | 'large' | 'none'
  disabled?: boolean
  className?: string
}

const Button = ({
  onClick,
  children,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  className = '',
  ...rest
}: ButtonProps) => {
  const baseStyles = 'rounded focus:outline-none transition duration-200'
  const disabledStyles = disabled ? 'opacity-50 cursor-not-allowed' : ''

  // Dark text on the bright fills: white on `primary` is only 2.6:1.
  const variantStyles = {
    primary: 'bg-primary text-background hover:bg-accent',
    secondary: 'bg-surface-hover text-foreground hover:bg-border-strong',
    outline: disabled
      ? 'border border-primary text-primary'
      : 'border border-primary text-primary hover:bg-primary hover:text-background',
    danger: 'bg-danger text-background hover:brightness-110',
    ghost: 'border-none '
  }

  const sizeStyles = {
    none: '',
    small: 'px-2 py-1 text-sm',
    medium: 'px-4 py-2 text-base',
    large: 'px-6 py-3 text-lg'
  }

  return (
    <button
      onClick={onClick}
      className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${disabledStyles} ${className}`}
      disabled={disabled}
      {...rest}
    >
      {children}
    </button>
  )
}

export default Button
