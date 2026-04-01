import {
  OPCIONES_ESTADO_TICKET_FILTRO,
  TICKET_QUERY_PARAM,
} from '../constants/ticket-filtros-query-backend'
import { OPCIONES_TIPO_SOLICITUD } from '../constants/tipo-solicitud-opciones'
import type { EstadoTicket, TipoSolicitud } from '../types/ticket'
import type { TicketFiltrosQuery } from '../types/ticket-api'

const VALORES_ESTADO_VALIDOS = new Set<EstadoTicket>(
  OPCIONES_ESTADO_TICKET_FILTRO.map((o) => o.value),
)

const VALORES_TIPO_SOLICITUD_VALIDOS = new Set<TipoSolicitud>(
  OPCIONES_TIPO_SOLICITUD.map((o) => o.value),
)

const reUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const textoTieneValorParaQuery = (valor: string | undefined | null): valor is string =>
  valor != null && valor.trim() !== ''

/**
 * Quita claves sin valor útil (vacías o solo espacios) para no enviar query params que confundan
 * la validación del backend (`ValidarTicketFiltrosQuery`).
 */
export const normalizarTicketFiltrosQuery = (
  filtros: TicketFiltrosQuery | undefined,
): TicketFiltrosQuery | undefined => {
  if (filtros == null) {
    return undefined
  }
  const out: TicketFiltrosQuery = {}
  if (filtros.estado != null && textoTieneValorParaQuery(String(filtros.estado))) {
    out.estado = filtros.estado
  }
  if (
    filtros.tipoSolicitud != null &&
    textoTieneValorParaQuery(String(filtros.tipoSolicitud))
  ) {
    out.tipoSolicitud = filtros.tipoSolicitud
  }
  if (textoTieneValorParaQuery(filtros.departamentoSolicitanteId)) {
    out.departamentoSolicitanteId = filtros.departamentoSolicitanteId.trim()
  }
  if (textoTieneValorParaQuery(filtros.usuarioCreadorId)) {
    out.usuarioCreadorId = filtros.usuarioCreadorId.trim()
  }
  if (textoTieneValorParaQuery(filtros.responsableId)) {
    out.responsableId = filtros.responsableId.trim()
  }
  if (
    out.estado == null &&
    out.tipoSolicitud == null &&
    out.departamentoSolicitanteId == null &&
    out.usuarioCreadorId == null &&
    out.responsableId == null
  ) {
    return undefined
  }
  return out
}

/**
 * Arma {@link TicketFiltrosQuery} solo con campos no vacíos (se serializan a snake_case en la URL).
 */
export const construirTicketFiltrosQuery = (input: {
  estado: EstadoTicket | ''
  tipoSolicitud: TipoSolicitud | ''
  departamentoSolicitanteId: string
  usuarioCreadorId: string
  responsableId: string
}): TicketFiltrosQuery | undefined => {
  const f: TicketFiltrosQuery = {}
  if (input.estado !== '') {
    f.estado = input.estado
  }
  if (input.tipoSolicitud !== '') {
    f.tipoSolicitud = input.tipoSolicitud
  }
  const dept = input.departamentoSolicitanteId.trim()
  if (dept !== '') {
    f.departamentoSolicitanteId = dept
  }
  const creador = input.usuarioCreadorId.trim()
  if (creador !== '') {
    f.usuarioCreadorId = creador
  }
  const resp = input.responsableId.trim()
  if (resp !== '') {
    f.responsableId = resp
  }
  return normalizarTicketFiltrosQuery(f)
}

/**
 * Lee query de la URL de Mis tickets (`TICKET_QUERY_PARAM`, snake_case en la URL).
 * Omite valores que no coincidan con enums/UUID para no romper el listado.
 */
export const parseTicketFiltrosDesdeSearchParams = (
  params: URLSearchParams,
): TicketFiltrosQuery | undefined => {
  const q = TICKET_QUERY_PARAM
  const f: TicketFiltrosQuery = {}
  const estadoRaw = params.get(q.estado)
  if (estadoRaw != null && estadoRaw !== '') {
    if (VALORES_ESTADO_VALIDOS.has(estadoRaw as EstadoTicket)) {
      f.estado = estadoRaw as EstadoTicket
    }
  }
  const tipoRaw = params.get(q.tipoSolicitud)
  if (tipoRaw != null && tipoRaw !== '') {
    if (VALORES_TIPO_SOLICITUD_VALIDOS.has(tipoRaw as TipoSolicitud)) {
      f.tipoSolicitud = tipoRaw as TipoSolicitud
    }
  }
  const dept = params.get(q.departamentoSolicitanteId)?.trim()
  if (dept != null && dept !== '' && reUuid.test(dept)) {
    f.departamentoSolicitanteId = dept
  }
  const creador = params.get(q.usuarioCreadorId)?.trim()
  if (creador != null && creador !== '' && reUuid.test(creador)) {
    f.usuarioCreadorId = creador
  }
  const resp = params.get(q.responsableId)?.trim()
  if (resp != null && resp !== '' && reUuid.test(resp)) {
    f.responsableId = resp
  }
  return normalizarTicketFiltrosQuery(f)
}
