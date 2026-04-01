import type { AuthState } from './auth-reducer'
import { extraerAccesoExpiraEnMsDesdeJwt } from './jwt-exp'
import { solicitarRefreshTokens } from '../lib/api-client'
import { esApiNetworkError } from '../lib/api-network-error'
import { parseJson } from '../lib/parse-json'
import type { LoginResponse, RefreshRequest } from '../types/auth'

/** Margen ante desfase de reloj y “casi vencido”. */
const MARGEN_EXP_MS = 10_000

/** Un solo intento de bootstrap por carga de página (evita doble `refresh` en React StrictMode). */
let bootstrapArranqueEjecutado = false

/**
 * `true` si conviene llamar a `/api/auth/refresh` al arrancar: hay refresh y el access falta o el JWT tiene `exp` vencido.
 * Si no se puede leer `exp` (no JWT), no se fuerza refresh aquí (F2.5 / primer 401).
 */
export const debeIntentarRefreshAlBootstrap = (estado: AuthState): boolean => {
  const refresh = estado.refreshToken
  if (refresh == null || refresh === '') {
    return false
  }
  const access = estado.accessToken
  if (access == null || access === '') {
    return true
  }
  const expMs = extraerAccesoExpiraEnMsDesdeJwt(access)
  if (expMs == null) {
    return false
  }
  return expMs <= Date.now() + MARGEN_EXP_MS
}

interface ParametrosBootstrapSesion {
  estado: AuthState
  actualizarTokens: (accessToken: string, refreshToken: string) => void
  cerrarSesion: () => void
}

/**
 * Una sola petición de refresh al cargar si el access está vencido o ausente.
 * No registra tokens. Errores HTTP de refresh → cierre de sesión; error de red → se mantiene estado (reintento al usar la API).
 * Éxito → **`actualizarTokens`** (paso 3.3 — mismo persist que el flujo 401).
 */
export const ejecutarBootstrapSesion = async (
  params: ParametrosBootstrapSesion,
): Promise<void> => {
  if (bootstrapArranqueEjecutado) {
    return
  }
  bootstrapArranqueEjecutado = true
  const { estado, actualizarTokens, cerrarSesion } = params
  if (!debeIntentarRefreshAlBootstrap(estado)) {
    return
  }
  const refresh = estado.refreshToken
  if (refresh == null || refresh === '') {
    return
  }
  try {
    const cuerpo: RefreshRequest = { refreshToken: refresh }
    const res = await solicitarRefreshTokens(cuerpo)
    if (!res.ok) {
      cerrarSesion()
      return
    }
    const data = await parseJson<LoginResponse>(res)
    actualizarTokens(data.accessToken, data.refreshToken)
  } catch (err) {
    if (esApiNetworkError(err)) {
      return
    }
    cerrarSesion()
  }
}
