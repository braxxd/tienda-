/**
 * Cuerpos de petición y filtros de query alineados con el backend.
 *
 * @see `backend/internal/handler/ticket_handler.go` — `CrearTicketInput`.
 * @see `backend/internal/handler/mensaje_handler.go` — `CrearMensajeInput`.
 * @see `backend/internal/handler/validacion.go` — `ValidarTicketFiltrosQuery`.
 */

import type { EstadoTicket, TipoSolicitud } from './ticket'

/**
 * Body JSON de `POST /api/tickets` (tags `json` en `CrearTicketInput`).
 * Rol **solicitante** no debe enviar `departamentoSolicitanteId` (el servidor usa el departamento del usuario).
 * Rol **administrador**: `departamentoSolicitanteId` obligatorio (UUID).
 */
export interface CrearTicketCuerpo {
  tipoSolicitud: TipoSolicitud
  descripcion: string
  departamentoSolicitanteId?: string
}

/**
 * Solo `tipoSolicitud` y `descripcion` — flujo solicitante (y no-admin en general).
 * **No** incluir `departamentoSolicitanteId`; el backend toma el departamento del usuario autenticado.
 */
export interface CrearTicketCuerpoSolicitante {
  tipoSolicitud: TipoSolicitud
  descripcion: string
}

/**
 * Body JSON de `POST /api/tickets/:ticketId/mensajes`.
 */
export interface CrearMensajeCuerpo {
  contenido: string
}

/**
 * Filtros opcionales de `GET /api/tickets`. En la URL usan **snake_case** (ver
 * `TICKET_QUERY_PARAM` en `constants/ticket-filtros-query-backend.ts`):
 * - `estado` — `pendiente` | `en_proceso` | `finalizado` | `cancelado`
 * - `tipo_solicitud` — valor de `TipoSolicitud` del dominio
 * - `departamento_solicitante_id` — UUID
 * - `usuario_creador_id` — UUID
 * - `responsable_id` — UUID
 *
 * Serialización: `normalizarTicketFiltrosQuery` omite vacíos; `construirSearchParamsTickets` /
 * `construirTicketFiltrosQuery`.
 */
export interface TicketFiltrosQuery {
  estado?: EstadoTicket
  tipoSolicitud?: TipoSolicitud
  departamentoSolicitanteId?: string
  usuarioCreadorId?: string
  responsableId?: string
}

/**
 * Respuesta de `GET /api/tickets/resumen` — `domain.TicketResumenHome` (JSON camelCase).
 */
export interface TicketResumenHome {
  abiertos: number
  sinAsignar: number
  proximoVencerEstimado: number
  vencidosEstimado: number
}

/** Respuesta de `GET /api/tickets/metricas/altas-por-dia` (Fase 6). */
export interface TicketAltasPorDiaMeta {
  zonaHoraria: string
  granularidad: string
  desde: string
  hasta: string
}

export interface TicketAltasPorDiaPunto {
  fecha: string
  cantidad: number
}

export interface TicketAltasPorDiaResponse {
  serie: TicketAltasPorDiaPunto[]
  meta: TicketAltasPorDiaMeta
}
