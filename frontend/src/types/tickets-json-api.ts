/**
 * Punto único de importación de contratos JSON del dominio tickets (respuestas, cuerpos y filtros).
 *
 * @see `backend/internal/domain/types.go` — `Ticket`, `Mensaje`, `Adjunto`.
 * @see `backend/internal/handler/ticket_handler.go` — `CrearTicketInput`.
 * @see `backend/internal/handler/mensaje_handler.go` — `CrearMensajeInput`.
 */

export type {
  Adjunto,
  AdjuntoMetadatosSubida,
} from './adjunto'
export type {
  CrearMensajeCuerpo,
  CrearTicketCuerpo,
  CrearTicketCuerpoSolicitante,
  TicketFiltrosQuery,
} from './ticket-api'
export type { Mensaje } from './mensaje'
export type {
  EstadoTicket,
  Ticket,
  TicketDetalle,
  TicketListadoItem,
  TipoSolicitud,
} from './ticket'
