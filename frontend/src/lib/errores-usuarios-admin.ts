import type { ApiHttpError } from './parse-error-response'

/**
 * Fase 4.3 — Mensaje UX cuando el backend responde **403** (solo administrador en rutas `/api/usuarios/*`).
 */
export const mensajeError403UsuariosAdmin = (): string =>
  'No tenés permiso para esta operación. Las rutas de usuarios requieren rol administrador.'

/**
 * Mensaje global para la UI ante fallo de `POST /api/usuarios` (400, 409, 403, 5xx).
 * Prioriza el texto del API; refuerza genéricos conocidos (p. ej. 409 “recurso duplicado”).
 */
export const resolverMensajeGlobalCrearUsuarioApi = (err: ApiHttpError): string => {
  const base = err.message.trim()
  const s = err.status
  if (s === 409) {
    if (base === '' || /^recurso duplicado\.?$/i.test(base)) {
      return 'Ese email ya está registrado. Usá otro correo o editá el usuario existente.'
    }
    return base
  }
  if (s === 400) {
    if (base !== '') {
      return base
    }
    return 'Los datos no son válidos. Revisá los campos o los mensajes bajo cada uno.'
  }
  if (s === 403) {
    return mensajeError403UsuariosAdmin()
  }
  if (s >= 500) {
    return base !== '' ? base : 'El servidor no pudo completar el alta. Intentá más tarde.'
  }
  return base !== '' ? base : 'No se pudo crear el usuario.'
}
