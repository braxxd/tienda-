/**
 * Contratos JSON de usuarios alineados a `domain.Usuario` y handlers en el backend.
 *
 * ---
 * **Fase 1 — `POST /api/usuarios`** (`handler.CrearUsuarioInput`, `ValidarCrearUsuarioInput`, `handleCrearUsuario`)
 *
 * - **Éxito:** **201 Created** — cuerpo JSON = {@link UsuarioApi} (misma forma que GET; sin contraseña).
 * - **401** — token ausente o inválido (middleware de autenticación).
 * - **403** — rol distinto de administrador (`verificarAdmin`).
 * - **400** — JSON inválido, validación de campos, contraseña según política, o departamento inexistente (FK / entrada).
 * - **409** — email duplicado (mensaje típico: `email ya registrado`).
 *
 * **Contraseña en el JSON:** el backend acepta `contraseña` y/o `password` (mismo significado). Si vienen ambos,
 * deben ser iguales. La SPA enviará solo {@link CrearUsuarioCuerpo.contraseña} para alinear con login y UI en español.
 *
 * **Política de contraseña (backend):** mínimo 8 caracteres Unicode, al menos una letra y un dígito, máximo 72 bytes
 * (`ValidarPoliticaContraseñaUsuario` / `usuario_contrasena.go`).
 *
 * **UX (decisión Fase 1):** pantalla dedicada en la SPA — {@link RUTA_ADMIN_USUARIO_NUEVO} — análoga a `/tickets/nuevo`
 * (formulario sin `id`, REST claro). No se reutiliza `AdminUsuarioEditarPage` en modo “nuevo” para evitar ramas y
 * conflicto con `:id` en la ruta actual.
 */

export type RolUsuarioApi = 'administrador' | 'solicitante' | 'imagen'

/** Ruta prevista en la SPA para el alta de usuario (solo admin); el router se cablea en fases posteriores. */
export const RUTA_ADMIN_USUARIO_NUEVO = '/admin/usuarios/nuevo' as const

export interface UsuarioApi {
  id: string
  nombre: string
  email: string
  departamentoId: string
  rol: RolUsuarioApi
  activo: boolean
  creadoEn: string
  actualizadoEn: string
}

/**
 * Body de `PUT /api/usuarios/{id}` — espejo de `handler.ActualizarUsuarioInput` / `ValidarActualizarUsuarioInput`.
 * Claves JSON: `nuevaContraseña`, `password` (opcionales; si ambas vienen deben coincidir).
 */
export interface ActualizarUsuarioCuerpo {
  nombre: string
  email: string
  departamentoId: string
  rol: RolUsuarioApi
  activo: boolean
  nuevaContraseña?: string
  password?: string
}

/**
 * Body JSON de `POST /api/usuarios` — espejo de `handler.CrearUsuarioInput`.
 * Campos obligatorios en backend: nombre, email, departamentoId (UUID), rol, activo, y contraseña en claro vía
 * `contraseña` o `password` (al menos uno).
 */
export interface CrearUsuarioCuerpo {
  nombre: string
  email: string
  departamentoId: string
  rol: RolUsuarioApi
  activo: boolean
  /**
   * Contraseña inicial. El backend también acepta la clave `password` por compatibilidad; en esta SPA no hace
   * falta enviarla si `contraseña` está definida.
   */
  contraseña: string
}
