import { type HTMLAttributes } from 'react'
import { cn } from './cn'

export type BadgeVariant =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'

export type BadgeSize = 'sm' | 'md'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
  size?: BadgeSize
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral:
    'border border-border bg-surface-muted text-foreground-secondary',
  primary:
    'border border-primary-soft bg-primary-soft text-primary-soft-fg',
  success:
    'border border-success-border bg-success-bg text-success-text',
  warning:
    'border border-warning-border bg-warning-bg text-warning-text',
  danger:
    'border border-danger-border bg-danger-bg text-danger-text',
}

const sizeClasses: Record<BadgeSize, string> = {
  sm: 'text-caption px-2 py-0.5',
  md: 'text-body px-2.5 py-1',
}

export const Badge = ({
  variant = 'neutral',
  size = 'sm',
  className,
  ...rest
}: BadgeProps) => (
  <span
    className={cn(
      'inline-flex max-w-full items-center rounded-control font-medium leading-none',
      variantClasses[variant],
      sizeClasses[size],
      className,
    )}
    {...rest}
  />
)
