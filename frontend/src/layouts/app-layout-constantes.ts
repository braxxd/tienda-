/**
 * Ancho máximo único del contenido bajo `AppLayout` (coincide con la cabecera).
 * No repetir `mx-auto max-w-6xl px-4` en páginas: el `Outlet` ya lo aplica.
 * Está permitido usar `max-w-*` menores en bloques internos (formularios, columnas).
 */
export const MAX_ANCHO_CONTENIDO_APP = 'max-w-6xl'

/**
 * Envoltura horizontal del contenido principal y de la cabecera (`max-w-6xl` + `px-4`).
 */
export const ANCHO_CONTENIDO_APP = `mx-auto w-full ${MAX_ANCHO_CONTENIDO_APP} px-4`
