import { type HTMLAttributes } from 'react'
import { cn } from './cn'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {}

export const Card = ({ className, ...rest }: CardProps) => (
  <div
    className={cn(
      'rounded-card border border-border bg-surface text-foreground shadow-card',
      className,
    )}
    {...rest}
  />
)

export interface CardHeaderProps extends HTMLAttributes<HTMLDivElement> {}

export const CardHeader = ({ className, ...rest }: CardHeaderProps) => (
  <div
    className={cn(
      'border-b border-border-subtle px-4 py-3 text-section-title font-semibold text-foreground',
      className,
    )}
    {...rest}
  />
)

export interface CardBodyProps extends HTMLAttributes<HTMLDivElement> {}

export const CardBody = ({ className, ...rest }: CardBodyProps) => (
  <div className={cn('p-4', className)} {...rest} />
)
