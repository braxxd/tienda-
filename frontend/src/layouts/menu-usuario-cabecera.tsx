import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Key, LogOut, Palette, User } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useLogout } from '../auth/use-logout'
import { RUTA_PERFIL_CONTRASENA } from '../perfil/perfil-anclas'
import { MenuUsuarioItem } from './menu-usuario-item'

export interface MenuUsuarioCabeceraProps {
  /** Texto visible en el botón que abre el panel (p. ej. nombre corto o “Usuario”). */
  etiquetaBoton: string
  /**
   * Nombre accesible del disparador si el contenido visible no es suficiente
   * (p. ej. solo icono o “▼”).
   */
  ariaLabelDisparador?: string
  /**
   * Tras cerrar el panel (enlaces, etc.); opcional si solo usás estado interno.
   */
  onCerrarMenu?: () => void
  /**
   * Cierra sesión; si no se pasa, se usa `useLogout` interno (misma API que “Salir” en `AppLayout`).
   */
  onCerrarSesion?: () => void
  /**
   * Estado de carga al usar `onCerrarSesion` externo; si se omite, se usa el de `useLogout` interno.
   */
  isLoggingOut?: boolean
  /** Correo del usuario; solo lectura en el bloque superior del panel (opcional). */
  email?: string
  /** Rol o etiqueta de rol; solo lectura en el bloque superior del panel (opcional). */
  rol?: string
  /**
   * Ruta a preferencias cuando exista en producto; si se omite o está vacía, el ítem es botón deshabilitado «Próximamente».
   */
  rutaPreferencias?: string
}

/**
 * Menú desplegable de usuario en cabecera (accesible).
 * Patrón **lista de acciones** (`role="region"` + botones; foco con Tab), no menú ARIA.
 * Panel: solo se monta si está abierto (Paso 8) para que no reciba foco al estar cerrado.
 * Escape cierra el panel (Paso 9).
 * Clic fuera del contenedor (`refContenedor`) cierra (Paso 10); el botón y el panel están dentro, no se fuerza doble cierre con el toggle.
 * Al cambiar de ruta (`useLocation`) se cierra (Paso 11). Requiere estar bajo `Router`.
 * Al abrir, foco al primer ítem (Paso 12): doble `requestAnimationFrame` + `queueMicrotask`.
 * Estructura: encabezado opcional → grupo navegación (perfil, contraseña, preferencias) → `border-t` → grupo sesión (cerrar).
 * Cierre: `onCerrarMenu` opcional; sesión: `onCerrarSesion` + `isLoggingOut` o `useLogout` por defecto.
 * Bloque superior opcional: `email` y/o `rol` (solo lectura).
 * Panel: `absolute` bajo el disparador; `z-30` por encima del `main` y sombras de cabecera (Fase 3 — viewport estrecho).
 * Iconos: `lucide-react` (User, Key, Palette, LogOut) decorativos con `aria-hidden`.
 * Tokens Bloque B/D (Paso 2): panel `border-border` + `bg-surface` + `shadow-card` + `rounded-card`; ítems
 * `text-body` / `text-foreground`, secundario `text-caption` + `text-foreground-muted`, foco `ring-ring-focus` + offset `surface`, hover `surface-muted`; cierre `text-danger` + `hover:bg-danger-bg/40`.
 * Ítems fila: `MenuUsuarioItem` (Paso 3 opcional).
 */
/** Panel flotante: tokens de tarjeta (Bloque B/D); sin `gray-*` / `blue-*`. */
const clasePanelMenu =
  'absolute right-0 top-full z-30 mt-1 min-w-[12rem] rounded-card border border-border bg-surface p-1 shadow-card'

/** Disparador: mismo anillo de foco que ítems; `min-w-0` + `truncate` para cabecera con `max-w-*` (viewport estrecho). */
const claseBotonDisparador =
  'min-w-0 w-full max-w-full truncate text-left rounded-control text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface'

/** Separador entre grupo navegación y grupo sesión (Paso 13). */
const claseSeparadorGrupoMenu = 'my-1 border-t border-border'

const claseIconoMenu = 'h-4 w-4'

export function MenuUsuarioCabecera({
  etiquetaBoton,
  ariaLabelDisparador,
  onCerrarMenu,
  onCerrarSesion: onCerrarSesionProp,
  isLoggingOut: isLoggingOutProp,
  email,
  rol,
  rutaPreferencias,
}: MenuUsuarioCabeceraProps) {
  const { logout: logoutInterno, isLoggingOut: isLoggingOutInterno } = useLogout()
  const isLoggingOut =
    onCerrarSesionProp != null ? (isLoggingOutProp ?? false) : isLoggingOutInterno
  const location = useLocation()
  const idReact = useId()
  const idSufijo = idReact.replace(/:/g, '')
  const idBoton = `menu-usuario-trigger-${idSufijo}`
  const idPanel = `menu-usuario-panel-${idSufijo}`

  const [menuAbierto, setMenuAbierto] = useState(false)
  const refBoton = useRef<HTMLButtonElement | null>(null)
  const refContenedor = useRef<HTMLDivElement | null>(null)
  const refPrimerItem = useRef<HTMLAnchorElement | null>(null)

  const cerrarMenu = useCallback(() => {
    setMenuAbierto(false)
    onCerrarMenu?.()
  }, [onCerrarMenu])

  useEffect(() => {
    if (!menuAbierto) {
      return undefined
    }
    const handleMouseDown = (event: MouseEvent) => {
      const objetivo = event.target
      if (!(objetivo instanceof Node)) {
        return
      }
      if (refContenedor.current?.contains(objetivo)) {
        return
      }
      cerrarMenu()
    }
    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [menuAbierto, cerrarMenu])

  useEffect(() => {
    if (!menuAbierto) {
      return undefined
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return
      }
      event.preventDefault()
      cerrarMenu()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [menuAbierto, cerrarMenu])

  useEffect(() => {
    setMenuAbierto((abierto) => {
      if (!abierto) {
        return abierto
      }
      onCerrarMenu?.()
      return false
    })
  }, [location.pathname, location.search, onCerrarMenu])

  useEffect(() => {
    if (!menuAbierto) {
      return undefined
    }
    let debeEnfocar = true
    const idAnimacion = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        queueMicrotask(() => {
          if (debeEnfocar) {
            refPrimerItem.current?.focus()
          }
        })
      })
    })
    return () => {
      debeEnfocar = false
      cancelAnimationFrame(idAnimacion)
    }
  }, [menuAbierto])

  const handleToggle = () => {
    setMenuAbierto((v) => !v)
  }

  const handleCerrarSesion = () => {
    cerrarMenu()
    if (onCerrarSesionProp != null) {
      onCerrarSesionProp()
      return
    }
    void logoutInterno()
  }

  const emailRecortado = email?.trim() ?? ''
  const rolRecortado = rol?.trim() ?? ''
  const mostrarCabeceraUsuario =
    emailRecortado.length > 0 || rolRecortado.length > 0
  const rutaPreferenciasRecortada = rutaPreferencias?.trim() ?? ''
  const preferenciasEsEnlace = rutaPreferenciasRecortada.length > 0

  return (
    <div
      ref={refContenedor}
      className="relative min-w-0 w-full overflow-visible"
    >
      <button
        ref={refBoton}
        id={idBoton}
        type="button"
        aria-expanded={menuAbierto}
        aria-controls={idPanel}
        aria-label={ariaLabelDisparador}
        onClick={handleToggle}
        className={claseBotonDisparador}
      >
        {etiquetaBoton}
      </button>
      {menuAbierto && (
        <div
          id={idPanel}
          className={clasePanelMenu}
          role="region"
          aria-labelledby={idBoton}
        >
          <div className="flex flex-col">
            {mostrarCabeceraUsuario ? (
              <div className="mb-1 border-b border-border px-2 pb-2 pt-1">
                {emailRecortado.length > 0 ? (
                  <p
                    className="truncate text-body text-foreground"
                    title={emailRecortado}
                  >
                    {emailRecortado}
                  </p>
                ) : null}
                {rolRecortado.length > 0 ? (
                  <p
                    className={`truncate text-caption text-foreground-muted ${emailRecortado.length > 0 ? 'mt-0.5' : ''}`}
                    title={rolRecortado}
                  >
                    {rolRecortado}
                  </p>
                ) : null}
              </div>
            ) : null}
            {/* Grupo 1 — navegación */}
            <MenuUsuarioItem
              ref={refPrimerItem}
              to="/perfil"
              icon={<User className={claseIconoMenu} strokeWidth={2} />}
              onClick={cerrarMenu}
            >
              Perfil
            </MenuUsuarioItem>
            <MenuUsuarioItem
              to={RUTA_PERFIL_CONTRASENA}
              icon={<Key className={claseIconoMenu} strokeWidth={2} />}
              onClick={cerrarMenu}
            >
              Cambiar contraseña
            </MenuUsuarioItem>
            {preferenciasEsEnlace ? (
              <MenuUsuarioItem
                to={rutaPreferenciasRecortada}
                icon={<Palette className={claseIconoMenu} strokeWidth={2} />}
                onClick={cerrarMenu}
              >
                Preferencias
              </MenuUsuarioItem>
            ) : (
              <MenuUsuarioItem
                icon={<Palette className={claseIconoMenu} strokeWidth={2} />}
                etiquetaSecundaria="Próximamente"
                aria-label="Preferencias — Próximamente"
              >
                Preferencias
              </MenuUsuarioItem>
            )}
            <div
              className={claseSeparadorGrupoMenu}
              role="presentation"
              aria-hidden="true"
            />
            {/* Grupo 2 — sesión */}
            <MenuUsuarioItem
              variant="danger"
              icon={<LogOut className={claseIconoMenu} strokeWidth={2} />}
              disabled={isLoggingOut}
              aria-busy={isLoggingOut}
              aria-label="Cerrar sesión"
              onClick={handleCerrarSesion}
            >
              {isLoggingOut ? 'Saliendo…' : 'Cerrar sesión'}
            </MenuUsuarioItem>
          </div>
        </div>
      )}
    </div>
  )
}
