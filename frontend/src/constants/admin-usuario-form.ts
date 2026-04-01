import { ROL_USUARIO } from '../auth/roles-app'
import { cn } from '../components/ui/cn'
import type { RolUsuarioApi } from '../types/usuario-api'

/** Opciones del `<select>` de rol — compartido entre alta y edición admin. */
export const opcionesRolUsuarioFormularioAdmin: {
  value: RolUsuarioApi
  etiqueta: string
}[] = [
  { value: ROL_USUARIO.administrador, etiqueta: 'Administrador' },
  { value: ROL_USUARIO.solicitante, etiqueta: 'Solicitante' },
  { value: ROL_USUARIO.imagen, etiqueta: 'Imagen' },
]

const focusVisibleRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface'

const focusVisibleRingControl = cn(
  focusVisibleRing,
  'focus-visible:border-border-strong',
)

/**
 * Select nativo (rol): mismos tokens que `Input` en `field.tsx` y filtros en `TicketsPage` / `TicketNuevoPage`.
 */
export const selectClasesUsuarioAdmin = cn(
  'w-full min-h-[2.5rem] rounded-control border border-border bg-surface px-3 py-2 text-body text-foreground shadow-sm',
  'transition-colors',
  focusVisibleRingControl,
  'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-foreground-muted',
)

/** Checkbox “usuario activo” — `accent-primary` + anillo de foco. */
export const checkboxClasesUsuarioAdmin = cn(
  'h-4 w-4 shrink-0 rounded border-border accent-primary',
  focusVisibleRing,
)

/**
 * `Link` con aspecto de botón primario (p. ej. “Nuevo usuario” en listado), alineado a `Button` `variant="primary"`.
 */
export const claseEnlacePrimarioComoBotonUsuarioAdmin = cn(
  'inline-flex items-center justify-center font-medium transition-colors rounded-control no-underline',
  focusVisibleRing,
  'bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover',
  'min-h-[2.5rem] px-4 py-2 text-body',
)

/**
 * `Link` con aspecto de botón secundario (cancelar), alineado a `Button` `variant="secondary"` + `size="md"`.
 */
export const claseEnlaceSecundarioComoBotonUsuarioAdmin = cn(
  'inline-flex items-center justify-center font-medium transition-colors rounded-control',
  focusVisibleRing,
  'border border-border bg-surface text-foreground shadow-sm hover:bg-surface-muted',
  'min-h-[2.5rem] px-4 py-2 text-body',
)

/** Banner de confirmación (flash) tras crear/editar — tokens `success-*`. */
export const claseBannerExitoUsuarioAdmin = cn(
  'rounded-card border border-success-border bg-success-bg px-3 py-2 text-body text-success-text',
)
