import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { cn } from '../components/ui/cn'

/** Mismo anillo de foco que cabecera y primitivos (`ring-ring-focus`). */
const focoNav =
  'outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-control'

/** Layout menú lateral: misma densidad que `MenuUsuarioItem` (`gap-2`, `px-3 py-2`). */
const sidebarLayout = cn(
  focoNav,
  'flex min-h-[2.25rem] w-full min-w-0 items-center gap-2 rounded-control px-3 py-2 text-body',
  'whitespace-normal',
)

const enlaceSidebarInactivo = cn(
  sidebarLayout,
  'border border-transparent text-foreground transition-colors',
  'hover:border-border-subtle hover:bg-surface-muted',
)

const enlaceSidebarActivo = cn(
  sidebarLayout,
  'border border-primary-soft bg-primary-soft text-primary-soft-fg transition-colors',
  'hover:border-primary-soft hover:bg-primary-soft hover:text-primary-soft-fg',
)

interface ItemNavPrincipalProps {
  to: string
  /** Solo activo en coincidencia exacta (p. ej. subrutas con `/tickets/:id`). */
  end?: boolean
  /** Icono decorativo (misma cuadrícula); contenedor con `aria-hidden`. */
  icon?: ReactNode
  children: ReactNode
}

export const ItemNavPrincipal = ({
  to,
  end = true,
  icon,
  children,
}: ItemNavPrincipalProps) => {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        isActive ? enlaceSidebarActivo : enlaceSidebarInactivo
      }
    >
      {({ isActive }) => (
        <>
          <span
            className={cn(
              'inline-flex h-5 w-5 shrink-0 items-center justify-center [&>svg]:h-4 [&>svg]:w-4',
              isActive ? 'text-primary-soft-fg' : 'text-foreground-muted',
            )}
            aria-hidden
          >
            {icon ?? null}
          </span>
          <span className="min-w-0">{children}</span>
        </>
      )}
    </NavLink>
  )
}
