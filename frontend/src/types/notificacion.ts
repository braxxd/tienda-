/**
 * Paso 3.3 — Notificación in-app.
 * @see `backend/internal/domain/types.go` (`Notificacion`, `TipoNotificacion`).
 */

/** `tipo_notificacion` / `domain.TipoNotificacion` */
export type TipoNotificacion = 'asignado' | 'nueva_respuesta' | 'finalizado' | 'cancelado'

export interface Notificacion {
  id: string
  usuarioId: string
  ticketId: string
  tipo: TipoNotificacion
  leida: boolean
  /** ISO 8601. */
  creadoEn: string
}
