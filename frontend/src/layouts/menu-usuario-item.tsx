import type { ReactNode, Ref } from 'react'
import { forwardRef } from 'react'
import { Link } from 'react-router-dom'

/** Icono decorativo en fila de ítem (neutral). */
const claseEnvoltorioIconoMenu =
  'inline-flex shrink-0 items-center justify-center text-foreground-muted'

/** Icono en ítem «Cerrar sesión» (hereda `text-danger` del botón). */
const claseEnvoltorioIconoMenuPeligro =
  'inline-flex shrink-0 items-center justify-center text-current'

/**
 * Ítems interactivos: `text-body` + `text-foreground`, hover `surface-muted`, foco `ring-ring-focus` + offset `surface`.
 */
const claseItemMenu =
  'flex w-full flex-row items-center gap-2 rounded-control px-3 py-2 text-left text-body text-foreground no-underline transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface'

const claseItemMenuDeshabilitado =
  `${claseItemMenu} cursor-not-allowed flex-col items-start gap-0.5 py-2.5 opacity-60 disabled:hover:bg-transparent`

const claseItemCerrarSesion =
  `${claseItemMenu} font-medium text-danger hover:bg-danger-bg/40 disabled:opacity-50 disabled:hover:bg-transparent`

export interface MenuUsuarioItemProps {
  icon?: ReactNode
  children: ReactNode
  /** Si existe, se renderiza `Link` (fila simple). */
  to?: string
  onClick?: () => void
  disabled?: boolean
  /** `danger`: cerrar sesión; ignorado si hay `etiquetaSecundaria`. */
  variant?: 'default' | 'danger'
  /**
   * Botón deshabilitado en dos líneas (sin `to`). Ej.: Preferencias + «Próximamente».
   */
  etiquetaSecundaria?: string
  'aria-label'?: string
  'aria-busy'?: boolean
}

/**
 * Fila de menú de usuario: `Link` o `button` con mismas clases base (tokens Bloque B/D).
 * Solo presentación; sin lógica de negocio.
 */
export const MenuUsuarioItem = forwardRef<
  HTMLAnchorElement | HTMLButtonElement,
  MenuUsuarioItemProps
>(function MenuUsuarioItem(
  {
    icon,
    children,
    to,
    onClick,
    disabled = false,
    variant = 'default',
    etiquetaSecundaria,
    'aria-label': ariaLabel,
    'aria-busy': ariaBusy,
  },
  ref,
) {
  const envoltorioIcono =
    variant === 'danger'
      ? claseEnvoltorioIconoMenuPeligro
      : claseEnvoltorioIconoMenu
  const iconoNodo =
    icon != null ? (
      <span className={envoltorioIcono} aria-hidden>
        {icon}
      </span>
    ) : null

  if (etiquetaSecundaria != null && etiquetaSecundaria !== '') {
    return (
      <button
        type="button"
        ref={ref as Ref<HTMLButtonElement>}
        disabled
        className={claseItemMenuDeshabilitado}
        aria-label={ariaLabel}
      >
        <div className="flex w-full flex-row items-start gap-2">
          {iconoNodo}
          <div className="flex min-w-0 flex-col items-start gap-0.5 text-left">
            <span className="text-body font-medium text-foreground">{children}</span>
            <span className="text-caption text-foreground-muted">{etiquetaSecundaria}</span>
          </div>
        </div>
      </button>
    )
  }

  if (to != null && to !== '') {
    return (
      <Link
        ref={ref as Ref<HTMLAnchorElement>}
        to={to}
        className={claseItemMenu}
        onClick={onClick}
      >
        {iconoNodo}
        <span className="min-w-0">{children}</span>
      </Link>
    )
  }

  const clasesBoton = variant === 'danger' ? claseItemCerrarSesion : claseItemMenu

  return (
    <button
      type="button"
      ref={ref as Ref<HTMLButtonElement>}
      className={clasesBoton}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-busy={ariaBusy}
    >
      {iconoNodo}
      <span className="min-w-0">{children}</span>
    </button>
  )
})

MenuUsuarioItem.displayName = 'MenuUsuarioItem'
