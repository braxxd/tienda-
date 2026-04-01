import type { CrearUsuarioCuerpo, RolUsuarioApi } from '../types/usuario-api'

/**
 * Cuerpo JSON de `POST /api/usuarios` alineado a `handler.CrearUsuarioInput` / `CrearUsuarioCuerpo`.
 */
export const construirCuerpoCrearUsuarioDto = (input: {
  nombre: string
  email: string
  departamentoId: string
  rol: RolUsuarioApi
  activo: boolean
  contraseñaPlana: string
}): CrearUsuarioCuerpo => ({
  nombre: input.nombre.trim(),
  email: input.email.trim(),
  departamentoId: input.departamentoId,
  rol: input.rol,
  activo: input.activo,
  contraseña: input.contraseñaPlana.trim(),
})
