/**
 * Mensaje de conversación por ticket (JSON camelCase).
 *
 * @see `backend/internal/domain/types.go` — `Mensaje`.
 *
 * - `GET /api/tickets/:id/mensajes` → `Mensaje[]`.
 * - `POST /api/tickets/:id/mensajes` → `Mensaje` (`201`, cuerpo del mensaje creado).
 */
export interface Mensaje {
  id: string
  ticketId: string
  usuarioId: string
  contenido: string
  /** `creado_en` — ISO 8601. */
  creadoEn: string
}
