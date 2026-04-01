/**
 * Capa HTTP del catálogo. La **caché en memoria** y el uso en formularios viven en
 * `departamentos/departamentos-context.tsx` (Fase 3.2).
 */
import { apiRequest } from './api-client'
import { parseJson } from './parse-json'
import type { Departamento } from '../types/departamento'

export const solicitarListadoDepartamentos = (): Promise<Response> => {
  return apiRequest({ path: '/api/departamentos', method: 'GET' })
}

export const parsearListadoDepartamentos = async (
  res: Response,
): Promise<Departamento[]> => {
  const data = await parseJson<Departamento[]>(res)
  return Array.isArray(data) ? data : []
}

/**
 * `GET /api/departamentos/{id}` — útil cuando solo hace falta un registro y no conviene depender del listado
 * (Fase 3.3 opcional). La mayoría de pantallas usan `useDepartamentos` + `obtenerDepartamentoPorId`.
 */
export const solicitarDepartamentoPorId = (id: string): Promise<Response> => {
  return apiRequest({
    path: `/api/departamentos/${encodeURIComponent(id)}`,
    method: 'GET',
  })
}

export const parsearDepartamento = async (
  res: Response,
): Promise<Departamento | null> => {
  if (!res.ok) {
    return null
  }
  const data = await parseJson<Departamento>(res)
  if (data == null || typeof data !== 'object') {
    return null
  }
  if (typeof data.id !== 'string' || typeof data.nombre !== 'string') {
    return null
  }
  return data
}
