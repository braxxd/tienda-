/**
 * Ticket y enums según JSON del backend (`encoding/json` sobre `domain.Ticket`).
 *
 * @see `backend/internal/domain/types.go` — `EstadoTicket`, `TipoSolicitud`, `Ticket`.
 */

/** Valores del enum PostgreSQL `estado_ticket` / `domain.EstadoTicket`. */
export type EstadoTicket = 'pendiente' | 'en_proceso' | 'finalizado' | 'cancelado'

/** Valores del enum PostgreSQL `tipo_solicitud` / `domain.TipoSolicitud`. */
export type TipoSolicitud =
  | 'verificacion_estudio'
  | 'validacion_reporte'
  | 'anulacion_factura'
  | 'validacion_seguro'
  | 'correccion_administrativa'
  | 'otro'

/**
 * Objeto ticket en JSON (camelCase). El backend devuelve la misma forma en:
 * - `GET /api/tickets` — cada elemento del array;
 * - `GET /api/tickets/:id` — objeto único;
 * - `POST /api/tickets` — recurso creado (`201`).
 *
 * Fechas: Go serializa `time.Time` como string RFC3339 / ISO 8601.
 */
export interface Ticket {
  id: string
  tipoSolicitud: TipoSolicitud
  descripcion: string
  usuarioCreadorId: string
  departamentoSolicitanteId: string
  responsableId?: string
  estado: EstadoTicket
  /** `fecha_creacion`. */
  fechaCreacion: string
  fechaCierre?: string
  creadoEn: string
  actualizadoEn: string
}

/** Un elemento de la lista: `GET /api/tickets` → `Ticket[]`. */
export type TicketListadoItem = Ticket

/** Detalle: `GET /api/tickets/:id` → `Ticket`. */
export type TicketDetalle = Ticket
