/**
 * Paso 2.6 — Error de transporte (`fetch` lanzó antes de obtener `Response`).
 * Distinto de `ApiHttpError` (respuesta HTTP con cuerpo) y de `!response.ok` (paso 2.5).
 */

export type ApiNetworkErrorReason = 'timeout' | 'network' | 'unknown'

export class ApiNetworkError extends Error {
  readonly reason: ApiNetworkErrorReason

  constructor(message: string, reason: ApiNetworkErrorReason) {
    super(message)
    this.name = 'ApiNetworkError'
    this.reason = reason
  }
}

export const esApiNetworkError = (e: unknown): e is ApiNetworkError =>
  e instanceof ApiNetworkError

const esAbortError = (e: unknown): boolean => {
  if (e instanceof Error && e.name === 'AbortError') {
    return true
  }
  return typeof DOMException !== 'undefined' && e instanceof DOMException && e.name === 'AbortError'
}

/**
 * Convierte el rechazo de `fetch` en {@link ApiNetworkError} con mensaje según causa (timeout vs red).
 */
export const normalizarErrorRedFetch = (error: unknown): never => {
  if (esAbortError(error)) {
    throw new ApiNetworkError(
      'Tiempo de espera agotado. Intente de nuevo.',
      'timeout',
    )
  }
  if (error instanceof TypeError) {
    throw new ApiNetworkError(
      'Sin conexión o el servidor no responde.',
      'network',
    )
  }
  const mensaje =
    error instanceof Error ? error.message : 'Error de red.'
  throw new ApiNetworkError(mensaje, 'unknown')
}
