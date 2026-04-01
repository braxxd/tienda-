import { forwardRef } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { cn } from './cn'

export type TextLinkVariant = 'default' | 'muted'

export interface TextLinkProps extends LinkProps {
  variant?: TextLinkVariant
}

const variantClasses: Record<TextLinkVariant, string> = {
  default:
    'text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-sm',
  muted:
    'text-foreground-muted underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-sm',
}

/**
 * Enlace interno con estilos de texto; usa `react-router` **`Link`**.
 * Para enlaces externos usá `<a href="..." className={textLinkClassName('default')} />`.
 */
export const TextLink = forwardRef<HTMLAnchorElement, TextLinkProps>(
  ({ variant = 'default', className, children, ...rest }, ref) => (
    <Link
      ref={ref}
      className={cn(variantClasses[variant], className)}
      {...rest}
    >
      {children}
    </Link>
  ),
)

TextLink.displayName = 'TextLink'

/** Clases para reutilizar en `<a href>` u otros enlaces. */
export const textLinkClassName = (variant: TextLinkVariant = 'default'): string =>
  variantClasses[variant]
