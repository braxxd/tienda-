/**
 * Metadatos de adjunto en JSON (el archivo binario no viaja en JSON; descarga por `GET /api/adjuntos/:id`).
 *
 * @see `backend/internal/domain/types.go` — `Adjunto`.
 *
 * Respuesta de subida multipart (`201`):
 * - `POST /api/tickets/:id/adjuntos`
 * - `POST /api/tickets/:id/mensajes/:mensajeId/adjuntos`
 *
 * `mensajeId` ausente: adjunto asociado al ticket (no a un mensaje concreto).
 */
export interface Adjunto {
  id: string
  ticketId: string
  mensajeId?: string
  nombreArchivo: string
  /** Ruta interna en servidor (el backend la incluye en JSON). */
  rutaAlmacenamiento: string
  tipoMime: string
  /** `tamano_bytes` en BD; JSON numérico. */
  tamanoBytes: number
  subidoPorId: string
  /** ISO 8601. */
  creadoEn: string
}

/** Metadatos devueltos tras subir un archivo (misma forma que {@link Adjunto}). */
export type AdjuntoMetadatosSubida = Adjunto
