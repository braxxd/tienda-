import type { EstadoTicket } from '../types/ticket'

/**
 * Nombres **exactos** de query string en `GET /api/tickets`
 * (`handleListarTickets` / `ValidarTicketFiltrosQuery` en el backend).
 *
 * No cubren proxies de antigüedad ni «sin asignar»; alcance efectivo de filtros: solo admin
 * (`metricas-ticket-fase0.md`, Fase 4 inventario).
 */
export const TICKET_QUERY_PARAM = {
  estado: 'estado',
  tipoSolicitud: 'tipo_solicitud',
  departamentoSolicitanteId: 'departamento_solicitante_id',
  usuarioCreadorId: 'usuario_creador_id',
  responsableId: 'responsable_id',
} as const

/** Etiquetas para selects de filtro por estado. */
export const OPCIONES_ESTADO_TICKET_FILTRO: ReadonlyArray<{
  value: EstadoTicket
  etiqueta: string
}> = [
  { value: 'pendiente', etiqueta: 'Pendiente' },
  { value: 'en_proceso', etiqueta: 'En proceso' },
  { value: 'finalizado', etiqueta: 'Finalizado' },
  { value: 'cancelado', etiqueta: 'Cancelado' },
]
