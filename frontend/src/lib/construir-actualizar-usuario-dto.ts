import type { ActualizarUsuarioCuerpo, RolUsuarioApi } from '../types/usuario-api'

/**
 * Cuerpo JSON de `PUT /api/usuarios/{id}` alineado a `handler.ActualizarUsuarioInput` en el backend
 * (`nombre`, `email`, `departamentoId`, `rol`, `activo`, `nuevaContraseña`/`password` opcionales).
 * No envía claves de contraseña si no hay cambio (equivalente a omitir en JSON).
 */
export const construirCuerpoActualizarUsuarioDto = (input: {
  nombre: string
  email: string
  departamentoId: string
  rol: RolUsuarioApi
  activo: boolean
  /** Si viene no vacío, se envían `nuevaContraseña` y `password` con el mismo valor (regla del servidor). */
  nuevaContraseñaPlana: string
}): ActualizarUsuarioCuerpo => {
  const base: ActualizarUsuarioCuerpo = {
    nombre: input.nombre.trim(),
    email: input.email.trim(),
    departamentoId: input.departamentoId,
    rol: input.rol,
    activo: input.activo,
  }
  const p = input.nuevaContraseñaPlana.trim()
  if (p === '') {
    return base
  }
  return {
    ...base,
    nuevaContraseña: p,
    password: p,
  }
}
