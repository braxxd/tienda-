/**
 * Textos de respaldo y títulos de error reutilizados en tickets, admin y otras pantallas con API.
 * Evita duplicar cadenas mágicas entre páginas.
 */

/** Listados (`GET` colecciones) — admin usuarios, tickets, etc. */
export const MENSAJE_FALLBACK_CARGAR_LISTADO =
  'No pudimos cargar el listado.' as const

export const TITULO_ERROR_CARGAR_LISTADO = 'No pudimos cargar el listado' as const

/** Edición de usuario (admin). */
export const MENSAJE_FALLBACK_CARGAR_USUARIO =
  'No se pudo cargar el usuario.' as const

export const MENSAJE_FALLBACK_GUARDAR = 'No se pudo guardar.' as const

/**
 * Mensajes de éxito tras `navigate(..., { state: { flash } })` hacia `/admin/usuarios`
 * (lo consume `AdminUsuariosPage` y `AdminUsuarioEditarPage` vía `location.state.flash`).
 */
export const FLASH_MENSAJE_USUARIO_CREADO = 'Usuario creado correctamente.' as const

export const FLASH_MENSAJE_USUARIO_ACTUALIZADO =
  'Usuario actualizado correctamente.' as const

/** Tickets — alta y detalle. */
export const MENSAJE_FALLBACK_CREAR_TICKET =
  'No se pudo crear el ticket.' as const

export const MENSAJE_FALLBACK_CARGAR_TICKET_DETALLE =
  'No se pudo cargar el ticket.' as const

export const TITULO_ERROR_CARGAR_TICKET_DETALLE =
  'No se pudo cargar el ticket' as const

export const MENSAJE_FALLBACK_CARGAR_HILO_MENSAJES =
  'No se pudo cargar el hilo de mensajes.' as const

export const MENSAJE_FALLBACK_ENVIAR_MENSAJE_TICKET =
  'No se pudo enviar el mensaje.' as const

export const MENSAJE_FALLBACK_SUBIR_ADJUNTO_TICKET =
  'No se pudo subir el archivo.' as const

export const MENSAJE_FALLBACK_SUBIR_ADJUNTO_MENSAJE =
  'No se pudo subir el archivo al mensaje.' as const

export const MENSAJE_FALLBACK_DESCARGAR_ADJUNTO =
  'No se pudo descargar el archivo. Probá de nuevo.' as const
