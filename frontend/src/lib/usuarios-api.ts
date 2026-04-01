import { apiRequestAutenticado } from './api-client'
import {
  extraerMensajeErrorApiTrasAutenticado,
  throwIfApiResponseNotOkTrasAutenticado,
} from './parse-error-response'
import { parseJson } from './parse-json'
import type {
  ActualizarUsuarioCuerpo,
  CrearUsuarioCuerpo,
  UsuarioApi,
} from '../types/usuario-api'

/**
 * Respuestas `!ok`: mismo flujo que listado/edición — solo `parse-error-response`, sin otro formato de error en
 * este archivo. {@link throwIfApiResponseNotOkTrasAutenticado} delega en `parseApiError` (mensaje + cuerpo JSON
 * `error`/`codigo` del backend) y suele lanzar `ApiHttpError` con `status` y mensaje ya formateado para UI.
 * El fallback `!res.ok` usa {@link extraerMensajeErrorApiTrasAutenticado} (misma política que el throw).
 * Tras `apiRequestAutenticado`, el **401** no lanza por el primer helper (política sesión); aquí se usa el fallback.
 */
const interpretarRespuestaOk = async <T>(res: Response): Promise<T> => {
  if (res.ok) {
    return parseJson<T>(res)
  }
  await throwIfApiResponseNotOkTrasAutenticado(res)
  if (!res.ok) {
    const m = await extraerMensajeErrorApiTrasAutenticado(res)
    throw new Error(m ?? `Error HTTP ${String(res.status)}`)
  }
  return parseJson<T>(res)
}

export const solicitarListadoUsuarios = async (): Promise<UsuarioApi[]> => {
  const res = await apiRequestAutenticado({
    path: '/api/usuarios',
    method: 'GET',
  })
  return interpretarRespuestaOk<UsuarioApi[]>(res)
}

export const solicitarUsuarioPorId = async (id: string): Promise<UsuarioApi> => {
  const res = await apiRequestAutenticado({
    path: `/api/usuarios/${encodeURIComponent(id)}`,
    method: 'GET',
  })
  return interpretarRespuestaOk<UsuarioApi>(res)
}

/**
 * Alta de usuario (solo administrador). `POST /api/usuarios` → **201 Created** con cuerpo JSON = {@link UsuarioApi}
 * (mismo shape que GET/PUT). `fetch` considera 201 como éxito (`res.ok`), así que {@link interpretarRespuestaOk}
 * parsea el JSON con el mismo helper que el resto del archivo (sin lógica duplicada).
 *
 * El objeto `cuerpo` se envía como JSON; `apiRequestAutenticado` fija `Content-Type: application/json` y serializa
 * igual que {@link solicitarActualizarUsuario} (`api-client`, Paso 2.3).
 *
 * **Errores:** idénticos a {@link solicitarListadoUsuarios} / {@link solicitarActualizarUsuario} vía
 * {@link interpretarRespuestaOk} (no hay rama especial para POST).
 */
export const solicitarCrearUsuario = async (
  cuerpo: CrearUsuarioCuerpo,
): Promise<UsuarioApi> => {
  const res = await apiRequestAutenticado({
    path: '/api/usuarios',
    method: 'POST',
    body: cuerpo,
  })
  return interpretarRespuestaOk<UsuarioApi>(res)
}

export const solicitarActualizarUsuario = async (
  id: string,
  cuerpo: ActualizarUsuarioCuerpo,
): Promise<UsuarioApi> => {
  const res = await apiRequestAutenticado({
    path: `/api/usuarios/${encodeURIComponent(id)}`,
    method: 'PUT',
    body: cuerpo,
  })
  return interpretarRespuestaOk<UsuarioApi>(res)
}
