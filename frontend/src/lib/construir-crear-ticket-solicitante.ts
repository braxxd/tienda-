import type { CrearTicketCuerpoSolicitante } from '../types/ticket-api'
import type { TipoSolicitud } from '../types/ticket'

/**
 * Cuerpo JSON de `POST /api/tickets` para roles que no son administrador.
 * Garantiza que no se envía `departamentoSolicitanteId` (no forma parte del objeto).
 */
export const construirCuerpoCrearTicketSolicitante = (input: {
  tipoSolicitud: TipoSolicitud
  descripcion: string
}): CrearTicketCuerpoSolicitante => ({
  tipoSolicitud: input.tipoSolicitud,
  descripcion: input.descripcion.trim(),
})
