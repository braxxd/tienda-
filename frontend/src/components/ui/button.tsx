import { type ButtonHTMLAttributes, forwardRef } from 'react'
import { cn } from './cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover disabled:hover:bg-primary',
  secondary:
    'border border-border bg-surface text-foreground shadow-sm hover:bg-surface-muted disabled:hover:bg-surface',
  ghost:
    'bg-transparent text-foreground hover:bg-surface-muted disabled:hover:bg-transparent',
  danger:
    'bg-danger text-white shadow-sm hover:opacity-90 disabled:hover:opacity-100',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'text-caption px-3 py-1.5 min-h-[2rem]',
  md: 'text-body px-4 py-2 min-h-[2.5rem]',
}

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface'

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      type = 'button',
      variant = 'primary',
      size = 'md',
      className,
      disabled,
      ...rest
    },
    ref,
  ) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors',
        'disabled:pointer-events-none disabled:opacity-50',
        'rounded-control',
        focusRing,
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...rest}
    />
  ),
)

Button.displayName = 'Button'
