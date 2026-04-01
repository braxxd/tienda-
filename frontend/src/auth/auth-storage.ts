import type { AuthState } from './auth-reducer'
import { fusionarUsuarioSesionConAccessToken } from './construir-usuario-sesion'
import type { UsuarioSesion } from '../types/auth'

/**
 * Persistencia espejo del estado de sesión (mismos tokens que `authReducer`).
 * Solo se rehidrata si hay `accessToken` y `refreshToken` no vacíos — alineado a la definición de sesión OK (README F0.2).
 * Clave versionada por si cambia el formato JSON.
 *
 * **Fase 2.3:** al leer, `usuarioId`/`rol` se **reconcilian** con `parsed.accessToken` vía
 * `fusionarUsuarioSesionConAccessToken` (misma regla que al rotar tokens). Así, si el JSON cacheado quedó
 * desfasado respecto al JWT, la UI sigue el token. El **email** solo viene del JSON persistido (no está en el JWT).
 */
export const CLAVE_SESION_SESSION_STORAGE = 'sistema-tickets:sesion:v1'

/** Tokens obligatorios; `usuario` opcional (email para UX; ver `UsuarioSesion` en `types/auth.ts`, paso 1.4). */
interface CuerpoSesionPersistida {
  accessToken: string
  refreshToken: string
  usuario?: UsuarioSesion | null
}

const esUsuarioSesion = (v: unknown): v is UsuarioSesion => {
  if (v == null || typeof v !== 'object') {
    return false
  }
  const o = v as Record<string, unknown>
  if (typeof o.email !== 'string' || o.email.length === 0) {
    return false
  }
  if (o.usuarioId !== undefined && typeof o.usuarioId !== 'string') {
    return false
  }
  if (o.rol !== undefined && typeof o.rol !== 'string') {
    return false
  }
  return true
}

const esCuerpoValido = (v: unknown): v is CuerpoSesionPersistida => {
  if (v == null || typeof v !== 'object') {
    return false
  }
  const o = v as Record<string, unknown>
  if (typeof o.accessToken !== 'string' || o.accessToken.length === 0) {
    return false
  }
  if (typeof o.refreshToken !== 'string' || o.refreshToken.length === 0) {
    return false
  }
  if (o.usuario !== undefined && o.usuario !== null && !esUsuarioSesion(o.usuario)) {
    return false
  }
  return true
}

/** Lee `sessionStorage` y devuelve estado inicial o `null` si no hay datos válidos. */
export const leerSesionPersistida = (): AuthState | null => {
  if (typeof globalThis.sessionStorage === 'undefined') {
    return null
  }
  try {
    const raw = globalThis.sessionStorage.getItem(CLAVE_SESION_SESSION_STORAGE)
    if (raw == null || raw === '') {
      return null
    }
    const parsed: unknown = JSON.parse(raw)
    if (!esCuerpoValido(parsed)) {
      return null
    }
    const usuarioBase = parsed.usuario ?? null
    // Fase 2.3 — recalcular siempre uid/rol desde el access guardado (fuente de claims en cliente).
    const usuario =
      usuarioBase != null
        ? fusionarUsuarioSesionConAccessToken(usuarioBase, parsed.accessToken)
        : null
    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      usuario,
    }
  } catch {
    return null
  }
}

/**
 * Persiste access + refresh (+ usuario) en `sessionStorage` (por pestaña).
 * Paso 3.3 — llamado tras **`establecerSesion`** / **`actualizarTokens`** en `auth-context.tsx`.
 */
export const guardarSesionEnSessionStorage = (state: AuthState): void => {
  if (typeof globalThis.sessionStorage === 'undefined') {
    return
  }
  if (
    state.accessToken == null ||
    state.accessToken === '' ||
    state.refreshToken == null ||
    state.refreshToken === ''
  ) {
    return
  }
  const cuerpo: CuerpoSesionPersistida = {
    accessToken: state.accessToken,
    refreshToken: state.refreshToken,
    usuario: state.usuario,
  }
  globalThis.sessionStorage.setItem(
    CLAVE_SESION_SESSION_STORAGE,
    JSON.stringify(cuerpo),
  )
}

export const limpiarSesionEnSessionStorage = (): void => {
  if (typeof globalThis.sessionStorage === 'undefined') {
    return
  }
  globalThis.sessionStorage.removeItem(CLAVE_SESION_SESSION_STORAGE)
}
