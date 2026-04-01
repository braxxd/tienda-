import { ApiValidacionError } from './api-validacion-error'
import { esApiNetworkError } from './api-network-error'
import { ApiHttpError } from './parse-error-response'

interface ErroresValidacionCrearTicket {
  tipoSolicitud?: string
  descripcion?: string
}

const MENSAJE_ERROR_TICKETS_POR_STATUS: Record<number, string> = {
  400: 'Solicitud incorrecta.',
  403: 'No tenés permiso para esta operación sobre tickets.',
  404: 'No se encontró el ticket solicitado.',
  409: 'No se pudo completar la operación por conflicto de estado del ticket.',
  413: 'El adjunto o la petición superan el tamaño permitido.',
  500: 'El servidor no pudo procesar la solicitud. Probá más tarde.',
}

const resolverMensajePorStatus = (status: number): string | null =>
  MENSAJE_ERROR_TICKETS_POR_STATUS[status] ?? null

/**
 * Mensaje asociado a un campo en `detalles` / `errors` del JSON de error (primer alias con texto).
 */
/**
 * Detalle opcional para banner: otros campos distintos a los ya mostrados bajo un input.
 */
export const armarDetalleOpcionalValidacion = (
  detalles: Readonly<Record<string, string>>,
  clavesYaMostradasBajoInput: string[],
): string | null => {
  const omitir = new Set(clavesYaMostradasBajoInput.map((k) => k.toLowerCase()))
  const partes: string[] = []
  for (const [clave, texto] of Object.entries(detalles)) {
    if (omitir.has(clave.toLowerCase())) {
      continue
    }
    if (texto.trim() !== '') {
      partes.push(`${clave}: ${texto}`)
    }
  }
  if (partes.length === 0) {
    return null
  }
  return partes.join(' · ')
}

export const obtenerMensajeDetalleCampoApi = (
  detalles: Readonly<Record<string, string>>,
  ...claves: string[]
): string | undefined => {
  for (const clave of claves) {
    const directo = detalles[clave]
    if (directo != null && directo.trim() !== '') {
      return directo
    }
    const lower = detalles[clave.toLowerCase()]
    if (lower != null && lower.trim() !== '') {
      return lower
    }
  }
  return undefined
}

export const resolverMensajeErrorTickets = (
  err: unknown,
  fallback: string,
): string => {
  if (esApiNetworkError(err)) {
    return err.message
  }
  if (err instanceof ApiValidacionError) {
    return err.message
  }
  if (err instanceof ApiHttpError) {
    const porStatus = resolverMensajePorStatus(err.status)
    if (porStatus != null) {
      return `${porStatus} ${err.message}`.trim()
    }
    return err.message
  }
  if (err instanceof Error) {
    return err.message
  }
  return fallback
}

export const extraerErroresValidacionCrearTicket = (
  err: unknown,
): ErroresValidacionCrearTicket => {
  if (err instanceof ApiValidacionError) {
    const d = err.detallesPorCampo
    const out: ErroresValidacionCrearTicket = {}
    const tipo = obtenerMensajeDetalleCampoApi(
      d,
      'tipo_solicitud',
      'tipoSolicitud',
    )
    const desc = obtenerMensajeDetalleCampoApi(d, 'descripcion')
    if (tipo != null) {
      out.tipoSolicitud = tipo
    }
    if (desc != null) {
      out.descripcion = desc
    }
    return out
  }
  if (!(err instanceof ApiHttpError) || err.status !== 400) {
    return {}
  }
  const mensaje = err.message.toLowerCase()
  const out: ErroresValidacionCrearTicket = {}
  if (mensaje.includes('tipo_solicitud') || mensaje.includes('tipo de solicitud')) {
    out.tipoSolicitud = err.message
  }
  if (mensaje.includes('descripcion') || mensaje.includes('descripción')) {
    out.descripcion = err.message
  }
  return out
}
