import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ROL_USUARIO, usuarioPuedeAccederModuloTickets } from '../auth/roles-app'
import { useAuth, useSesionClaims } from '../auth/auth-context'
import { useLogout } from '../auth/use-logout'
import { Button, TextLink } from '../components/ui'
import { ANCHO_CONTENIDO_APP } from './app-layout-constantes'
import { ListaNavApp } from './lista-nav-app'
import { MenuUsuarioCabecera } from './menu-usuario-cabecera'

/** Texto del disparador del menú: parte local del correo o «Usuario». */
function obtenerEtiquetaCortaEmail(email: string | undefined): string {
  if (email == null || email.trim() === '') {
    return 'Usuario'
  }
  const local = email.split('@')[0]?.trim() ?? ''
  if (local.length === 0) {
    return 'Usuario'
  }
  return local.length > 28 ? `${local.slice(0, 25)}…` : local
}

const focoMarca =
  'outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-md'

const ID_NAV_MOVIL = 'nav-appshell-movil'
const ID_BOTON_NAV_MOVIL = 'nav-appshell-movil-boton'

/**
 * Layout B — área de aplicación: cabecera + navegación principal + zona de contenido con scroll.
 *
 * Capas de fondo (tokens):
 * - Shell: `bg-surface-muted` (página).
 * - Cabecera y aside: `bg-surface` + bordes; cabecera con `shadow-sm` (jerarquía frente al contenido).
 * - `main`: `bg-surface-muted`, scroll vertical; interior con `ANCHO_CONTENIDO_APP` (`app-layout-constantes.ts`).
 * Cabecera autenticada: `MenuUsuarioCabecera` (cuenta + cerrar sesión) en lugar de email + botón «Salir» sueltos.
 * La fila de cabecera y el bloque del menú usan `overflow-visible` para que el panel absoluto no quede recortado.
 * Tras la cabecera, la fila de contenido (`main` + nav móvil) usa `relative z-0` para quedar por debajo del `header` (`z-10`) en el apilamiento.
 * Fase 3 — Invitado: sin `MenuUsuarioCabecera`; solo `TextLink` «Iniciar sesión» → `/login`. Rama exclusiva `isAuthenticated ? … : …`.
 *
 * Responsive (`md` = 768px): móvil usa panel colapsable con botón; `md+` mantiene aside columna fijo.
 */
export const AppLayout = () => {
  const location = useLocation()
  const { isAuthenticated, usuario } = useAuth()
  const { claims, usuarioTieneRol } = useSesionClaims()
  const { logout, isLoggingOut } = useLogout()
  const rolCabecera = claims?.rol ?? usuario?.rol
  const esAdmin = usuarioTieneRol(ROL_USUARIO.administrador)
  const puedeVerTickets = usuarioPuedeAccederModuloTickets(usuarioTieneRol)
  const puedeVerDemoAdjuntos =
    esAdmin || usuarioTieneRol(ROL_USUARIO.imagen)

  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false)

  useEffect(() => {
    setMenuMovilAbierto(false)
  }, [location.pathname])

  useEffect(() => {
    if (!menuMovilAbierto) {
      return undefined
    }
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuMovilAbierto(false)
      }
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [menuMovilAbierto])

  const handleToggleMenuMovil = () => {
    setMenuMovilAbierto((v) => !v)
  }

  const propsListaNav = {
    puedeVerTickets,
    esAdmin,
    puedeVerDemoAdjuntos,
  }

  const handleCerrarSesion = () => {
    void logout()
  }

  const emailCabecera = usuario?.email
  const etiquetaBotonMenuUsuario = obtenerEtiquetaCortaEmail(emailCabecera)
  const ariaDisparadorMenuUsuario =
    emailCabecera != null
      ? rolCabecera != null && rolCabecera !== ''
        ? `Menú de cuenta: ${emailCabecera}, ${rolCabecera}`
        : `Menú de cuenta: ${emailCabecera}`
      : 'Menú de cuenta'

  return (
    <div className="flex min-h-screen flex-col bg-surface-muted">
      <header className="relative z-10 shrink-0 overflow-visible border-b border-border bg-surface shadow-sm">
        <div className="w-full overflow-visible px-2 sm:px-3 md:px-4">
          <div className="flex min-h-14 items-center gap-2 sm:gap-3 overflow-visible">
            {/* Marca */}
            <div className="flex min-w-0 flex-1 items-center gap-2 overflow-visible sm:gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-card bg-primary text-caption font-bold text-primary-foreground"
                aria-hidden="true"
              >
                ST
              </div>
              <NavLink
                to="/app"
                end
                className={({ isActive }) =>
                  `${focoMarca} truncate text-lg font-semibold ${isActive ? 'text-primary' : 'text-foreground'}`
                }
              >
                Sistema de Tickets
              </NavLink>
            </div>
            {/* Derecha: solo una rama — sesión (`MenuUsuarioCabecera`) o invitado (`TextLink` login). */}
            <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:gap-3 overflow-visible">
              {isAuthenticated ? (
                <div
                  id="cabecera-usuario-actual"
                  className="relative z-10 min-w-0 max-w-[9rem] shrink-0 overflow-visible sm:max-w-[13rem] md:max-w-xs"
                >
                  <MenuUsuarioCabecera
                    etiquetaBoton={etiquetaBotonMenuUsuario}
                    ariaLabelDisparador={ariaDisparadorMenuUsuario}
                    onCerrarSesion={handleCerrarSesion}
                    isLoggingOut={isLoggingOut}
                    email={emailCabecera}
                    rol={rolCabecera ?? undefined}
                  />
                </div>
              ) : (
                <TextLink to="/login" variant="default" className="text-body">
                  Iniciar sesión
                </TextLink>
              )}
            </div>
          </div>
        </div>
      </header>
      <div className="relative z-0 flex min-h-0 flex-1 flex-col md:flex-row">
        {/* Móvil (< md): panel colapsable; mismo breakpoint que `md:flex` del aside. */}
        <div className="shrink-0 border-b border-border bg-surface md:hidden">
          <div className={ANCHO_CONTENIDO_APP}>
            <div className="flex min-h-12 items-center py-2">
              <Button
                id={ID_BOTON_NAV_MOVIL}
                type="button"
                variant="ghost"
                size="sm"
                aria-expanded={menuMovilAbierto}
                aria-controls={ID_NAV_MOVIL}
                onClick={handleToggleMenuMovil}
              >
                {menuMovilAbierto ? 'Cerrar menú' : 'Menú de navegación'}
              </Button>
            </div>
          </div>
          {menuMovilAbierto ? (
            <nav
              id={ID_NAV_MOVIL}
              className={`border-t border-border ${ANCHO_CONTENIDO_APP} flex flex-col gap-1.5 py-3 pb-4`}
              aria-label="Aplicación"
            >
              <ListaNavApp {...propsListaNav} />
            </nav>
          ) : null}
        </div>

        <aside
          className="hidden shrink-0 flex-col gap-1.5 border-b border-border bg-surface px-2 py-3 md:flex md:w-56 md:border-b-0 md:border-r"
          aria-label="Aplicación"
        >
          <ListaNavApp {...propsListaNav} />
        </aside>
        <main
          id="contenido-principal"
          className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface-muted"
        >
          <div
            className={`${ANCHO_CONTENIDO_APP} flex flex-1 flex-col overflow-y-auto py-6 md:py-section`}
          >
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
