/**
 * Paso 3.3 — `Usuario` en API (sin `passwordHash`; JSON `json:"-"` en Go).
 * @see `backend/internal/domain/types.go` (`Usuario`, `RolUsuario`).
 */

/** `rol_usuario` / `domain.RolUsuario` */
export type RolUsuario = 'administrador' | 'solicitante' | 'imagen'

export interface Usuario {
  id: string
  nombre: string
  email: string
  departamentoId: string
  rol: RolUsuario
  activo: boolean
  /** ISO 8601 (respuesta JSON de `time.Time`). */
  creadoEn: string
  /** ISO 8601. */
  actualizadoEn: string
}
