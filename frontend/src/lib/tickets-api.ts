/**
 * Cliente del API de tickets, mensajes y adjuntos.
 *
 * **Autenticación:** todas las peticiones van por {@link apiRequestAutenticado} — el mismo
 * mecanismo que `usuarios-api.ts`, gestión de usuarios admin y datos de perfil: el token
 * `Authorization: Bearer` lo inyecta el cliente usando el access vigente
 * (`obtenerAccessTokenParaApi`, registrado desde `AuthProvider`). No repetir Bearer en
 * componentes ni usar `fetch` directo a `/api/tickets` o `/api/adjuntos` para estos flujos.
 *
 * **401 y refresh:** resuelto dentro de `apiRequestAutenticado` (reintento tras refresh).
 * **Errores en UI:** tras la petición autenticada, el helper interno usa
 * `extraerMensajeErrorApiTrasAutenticado` / `throwIfApiResponseNotOkTrasAutenticado` (paso 3.6).
 *
 * **Resumen home (Fase 3):** {@link obtenerResumenTicketsHome} — `GET /api/tickets/resumen` (sin traer el listado completo).
 *
 * **Multipart (paso 5):** subidas de adjuntos usan `FormData` con el fichero bajo
 * {@link ADJUNTO_CAMPO_FORMULARIO_ARCHIVO} (`archivo`). **No** se envía
 * `Content-Type: application/json`; `api-client` omite `Content-Type` en `FormData` para que el
 * navegador fije `multipart/form-data` y el `boundary`.
 */

import { ADJUNTO_CAMPO_FORMULARIO_ARCHIVO } from '../constants/adjunto-upload'
import { TICKET_QUERY_PARAM } from '../constants/ticket-filtros-query-backend'
import { buildApiUrl } from '../config/api-base-url'
import { ApiValidacionError } from './api-validacion-error'
import { apiRequestAutenticado } from './api-client'
import {
  extraerResultadoErrorApiTrasAutenticado,
  formatearMensajeErrorHttpAmigable,
} from './parse-error-response'
import { parseJson } from './parse-json'
import type { Adjunto } from '../types/adjunto'
import type {
  CrearMensajeCuerpo,
  CrearTicketCuerpo,
  CrearTicketCuerpoSolicitante,
  TicketAltasPorDiaResponse,
  TicketFiltrosQuery,
  TicketResumenHome,
} from '../types/ticket-api'
import type { Mensaje } from '../types/mensaje'
import type { Ticket } from '../types/ticket'
import { normalizarTicketFiltrosQuery } from './construir-ticket-filtros-query'

const lanzarErrorDesdeRespuesta = async (res: Response): Promise<never> => {
  const resultado = await extraerResultadoErrorApiTrasAutenticado(res)
  if (resultado == null) {
    throw new Error(formatearMensajeErrorHttpAmigable(res.status, ''))
  }
  const mensajeApi = resultado.mensaje.trim()
  const msg = formatearMensajeErrorHttpAmigable(res.status, mensajeApi)
  const detalles = resultado.detallesPorCampo
  if (detalles != null && Object.keys(detalles).length > 0) {
    throw new ApiValidacionError(msg, { ...detalles })
  }
  throw new Error(msg)
}

const interpretarRespuestaJsonOk = async <T>(res: Response): Promise<T> => {
  if (!res.ok) {
    await lanzarErrorDesdeRespuesta(res)
  }
  return parseJson<T>(res)
}

/**
 * Serializa {@link TicketFiltrosQuery} a query string con {@link TICKET_QUERY_PARAM}.
 * Aplica {@link normalizarTicketFiltrosQuery}: no añade claves vacías ni solo espacios.
 */
export const construirSearchParamsTickets = (
  filtros: TicketFiltrosQuery | undefined,
): string => {
  const f = normalizarTicketFiltrosQuery(filtros)
  if (f == null) {
    return ''
  }
  const p = new URLSearchParams()
  const q = TICKET_QUERY_PARAM
  if (f.estado != null) {
    p.set(q.estado, f.estado)
  }
  if (f.tipoSolicitud != null) {
    p.set(q.tipoSolicitud, f.tipoSolicitud)
  }
  if (f.departamentoSolicitanteId != null) {
    p.set(q.departamentoSolicitanteId, f.departamentoSolicitanteId)
  }
  if (f.usuarioCreadorId != null) {
    p.set(q.usuarioCreadorId, f.usuarioCreadorId)
  }
  if (f.responsableId != null) {
    p.set(q.responsableId, f.responsableId)
  }
  const s = p.toString()
  return s === '' ? '' : `?${s}`
}

/**
 * Ruta interna a Mis tickets (`/tickets` + query) con la misma serialización que {@link listarTickets}
 * ({@link construirSearchParamsTickets}, mismos nombres que {@link TICKET_QUERY_PARAM}).
 * Para armar filtros desde selects vacíos/no vacíos: {@link construirTicketFiltrosQuery} en el listado.
 * Proxies 5/7 días y «sin asignar» no tienen filtro equivalente hoy → `undefined` → `/tickets` (Fase 5 en doc de métricas).
 */
export const construirRutaMisTickets = (filtros?: TicketFiltrosQuery): string => {
  const q = construirSearchParamsTickets(filtros)
  return `/tickets${q}`
}

/**
 * `GET /api/tickets` con filtros opcionales en query (`TICKET_QUERY_PARAM`).
 *
 * **Rol:** los filtros solo tienen efecto en servidor para **administrador** (`ListarTodos`).
 * Solicitante e imagen reciben lista fija por rol; el query no aplica (ver `metricas-ticket-fase0.md`, Fase 4 inventario).
 * **Críticos / proxies 5–7 días / sin asignar (NULL):** no se expresan con estos params; usar resumen o cálculo en dominio.
 */
export const listarTickets = async (
  filtros?: TicketFiltrosQuery,
): Promise<Ticket[]> => {
  const q = construirSearchParamsTickets(filtros)
  const res = await apiRequestAutenticado({
    path: `/api/tickets${q}`,
    method: 'GET',
  })
  return interpretarRespuestaJsonOk<Ticket[]>(res)
}

/** `GET /api/tickets/resumen` — conteos para la home; mismo alcance por rol que {@link listarTickets} sin filtros. */
export const obtenerResumenTicketsHome = async (): Promise<TicketResumenHome> => {
  const res = await apiRequestAutenticado({
    path: '/api/tickets/resumen',
    method: 'GET',
  })
  return interpretarRespuestaJsonOk<TicketResumenHome>(res)
}

export interface ObtenerAltasPorDiaParams {
  desde?: string
  hasta?: string
  granularidad?: 'dia'
}

/**
 * `GET /api/tickets/metricas/altas-por-dia` — serie de altas diarias (Fase 6).
 * Sin params: últimos 7 días UTC (mismo alcance por rol que el listado).
 */
export const obtenerAltasPorDiaTicketsHome = async (
  params?: ObtenerAltasPorDiaParams,
): Promise<TicketAltasPorDiaResponse> => {
  const p = new URLSearchParams()
  if (params?.desde != null && params.desde !== '') {
    p.set('desde', params.desde)
  }
  if (params?.hasta != null && params.hasta !== '') {
    p.set('hasta', params.hasta)
  }
  if (params?.granularidad != null) {
    p.set('granularidad', params.granularidad)
  }
  const qs = p.toString()
  const res = await apiRequestAutenticado({
    path: `/api/tickets/metricas/altas-por-dia${qs === '' ? '' : `?${qs}`}`,
    method: 'GET',
  })
  return interpretarRespuestaJsonOk<TicketAltasPorDiaResponse>(res)
}

/** `POST /api/tickets` — body según rol (incl. `departamentoSolicitanteId` para administrador). */
export const crearTicket = async (
  dto: CrearTicketCuerpo,
): Promise<Ticket> => {
  const res = await apiRequestAutenticado({
    path: '/api/tickets',
    method: 'POST',
    body: dto,
  })
  return interpretarRespuestaJsonOk<Ticket>(res)
}

/**
 * Variante solicitante: solo `tipoSolicitud` y `descripcion` (sin `departamentoSolicitanteId`).
 * Equivale a `crearTicket(dto)` con ese subtipo.
 */
export const crearTicketSolicitante = async (
  dto: CrearTicketCuerpoSolicitante,
): Promise<Ticket> => {
  // Blindaje de payload: para solicitante enviamos solo las claves mínimas del contrato.
  const body: CrearTicketCuerpoSolicitante = {
    tipoSolicitud: dto.tipoSolicitud,
    descripcion: dto.descripcion,
  }
  return crearTicket(body)
}

/** `GET /api/tickets/:id` */
export const obtenerTicket = async (id: string): Promise<Ticket> => {
  const res = await apiRequestAutenticado({
    path: `/api/tickets/${encodeURIComponent(id)}`,
    method: 'GET',
  })
  return interpretarRespuestaJsonOk<Ticket>(res)
}

/** `GET /api/tickets/:id/mensajes` */
export const listarMensajes = async (
  ticketId: string,
): Promise<Mensaje[]> => {
  const res = await apiRequestAutenticado({
    path: `/api/tickets/${encodeURIComponent(ticketId)}/mensajes`,
    method: 'GET',
  })
  return interpretarRespuestaJsonOk<Mensaje[]>(res)
}

/** `POST /api/tickets/:id/mensajes` — body `{ contenido }`. */
export const crearMensajeConCuerpo = async (
  ticketId: string,
  cuerpo: CrearMensajeCuerpo,
): Promise<Mensaje> => {
  const res = await apiRequestAutenticado({
    path: `/api/tickets/${encodeURIComponent(ticketId)}/mensajes`,
    method: 'POST',
    body: cuerpo,
  })
  return interpretarRespuestaJsonOk<Mensaje>(res)
}

/** Atajo: {@link crearMensajeConCuerpo} con solo el texto del mensaje. */
export const crearMensaje = async (
  ticketId: string,
  contenido: string,
): Promise<Mensaje> => crearMensajeConCuerpo(ticketId, { contenido })

/**
 * Cuerpo `multipart/form-data` para `POST …/adjuntos`: un solo campo, el fichero.
 * Misma clave que `AdjuntoFileInput` (`ADJUNTO_CAMPO_FORMULARIO_ARCHIVO`).
 */
const armarFormDataArchivo = (archivo: File): FormData => {
  const fd = new FormData()
  fd.set(ADJUNTO_CAMPO_FORMULARIO_ARCHIVO, archivo, archivo.name)
  return fd
}

/** `POST /api/tickets/:id/adjuntos` — multipart, campo {@link ADJUNTO_CAMPO_FORMULARIO_ARCHIVO}. */
export const subirAdjuntoTicket = async (
  ticketId: string,
  file: File,
): Promise<Adjunto> => {
  const res = await apiRequestAutenticado({
    path: `/api/tickets/${encodeURIComponent(ticketId)}/adjuntos`,
    method: 'POST',
    body: armarFormDataArchivo(file),
  })
  return interpretarRespuestaJsonOk<Adjunto>(res)
}

/** `POST /api/tickets/:id/mensajes/:mensajeId/adjuntos` — campo `archivo`. */
export const subirAdjuntoMensaje = async (
  ticketId: string,
  mensajeId: string,
  file: File,
): Promise<Adjunto> => {
  const res = await apiRequestAutenticado({
    path: `/api/tickets/${encodeURIComponent(ticketId)}/mensajes/${encodeURIComponent(mensajeId)}/adjuntos`,
    method: 'POST',
    body: armarFormDataArchivo(file),
  })
  return interpretarRespuestaJsonOk<Adjunto>(res)
}

/**
 * Intenta extraer el nombre de archivo de `Content-Disposition` (`filename="..."`).
 */
export const extraerNombreArchivoDesdeContentDisposition = (
  cabecera: string | null,
): string | null => {
  if (cabecera == null || cabecera === '') {
    return null
  }
  const m = /filename\*?=(?:UTF-8''|")?([^";\n]+)/i.exec(cabecera)
  if (m?.[1] != null) {
    return decodeURIComponent(m[1].replace(/^"+|"+$/g, ''))
  }
  const m2 = /filename="([^"]+)"/i.exec(cabecera)
  if (m2?.[1] != null) {
    return m2[1]
  }
  return null
}

export interface ResultadoDescargaAdjunto {
  blob: Blob
  /** Desde `Content-Disposition` o un valor por defecto. */
  nombreArchivoSugerido: string
  tipoMime: string
}

/**
 * URL del recurso `GET /api/adjuntos/:id` (relativa al origen o absoluta si hay `VITE_API_BASE_URL`).
 * **No** basta para abrir en una pestaña nueva: hace falta `Authorization: Bearer` — usá {@link descargarAdjunto}.
 */
export const descargarAdjuntoUrl = (id: string): string =>
  buildApiUrl(`/api/adjuntos/${encodeURIComponent(id)}`)

/**
 * `GET /api/adjuntos/:id` con token de sesión; devuelve el binario y metadatos para guardar o abrir con `blob`.
 */
export const descargarAdjunto = async (
  adjuntoId: string,
): Promise<ResultadoDescargaAdjunto> => {
  const res = await apiRequestAutenticado({
    path: `/api/adjuntos/${encodeURIComponent(adjuntoId)}`,
    method: 'GET',
  })
  if (!res.ok) {
    await lanzarErrorDesdeRespuesta(res)
  }
  const blob = await res.blob()
  const disp = res.headers.get('Content-Disposition')
  const nombre =
    extraerNombreArchivoDesdeContentDisposition(disp) ?? 'adjunto'
  const tipoMime =
    res.headers.get('Content-Type') ?? blob.type ?? 'application/octet-stream'
  return { blob, nombreArchivoSugerido: nombre, tipoMime }
}

// ——— Alias retrocompatibles (convención `solicitar*`) ———

export const solicitarListadoTickets = listarTickets
export const solicitarResumenTicketsHome = obtenerResumenTicketsHome
export const solicitarCrearTicket = crearTicket
export const solicitarCrearTicketSolicitante = crearTicketSolicitante
export const solicitarTicketPorId = obtenerTicket
export const solicitarListadoMensajes = listarMensajes
export const solicitarCrearMensaje = crearMensajeConCuerpo
export const solicitarSubirAdjuntoTicket = subirAdjuntoTicket
export const solicitarSubirAdjuntoMensaje = subirAdjuntoMensaje
export const solicitarDescargaAdjunto = descargarAdjunto
