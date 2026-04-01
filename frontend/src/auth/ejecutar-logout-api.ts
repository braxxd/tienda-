import { apiRequest } from '../lib/api-client'
import type { LogoutRequest } from '../types/auth'

/**
 * `POST /api/auth/logout` — **solo** `apiRequest` (sin `Authorization`). **No** `apiRequestAutenticado`.
 * Paso **2.3**; ver README «Logout (API)».
 */
export const solicitarLogout = async (
  cuerpo: LogoutRequest,
): Promise<Response> => {
  return apiRequest({
    path: '/api/auth/logout',
    method: 'POST',
    body: cuerpo,
  })
}

/**
 * Paso 4.1 — Solo la parte **remota** del logout: debe ejecutarse **antes** de **`cerrarSesion`**
 * en **`useLogout`** para enviar el **`refreshToken`** aún vigente.
 *
 * **Paso 4.2 — Robustez:** **`apiRequest`** solo lanza antes de **`Response`** en fallos de red /
 * timeout (**`ApiNetworkError`**). Cualquier excepción aquí se **atrapa y no se re-lanza**: el
 * **`await`** en **`useLogout`** termina igual y **`cerrarSesion`** corre — no deben quedar tokens
 * huérfanos por un logout remoto fallido. Las respuestas HTTP **`!ok`** no lanzan; no bloquean el flujo.
 */
export const ejecutarLogoutRemoto = async (
  refreshToken: string | null,
): Promise<void> => {
  if (refreshToken == null || refreshToken === '') {
    return
  }
  const cuerpo: LogoutRequest = { refreshToken }
  try {
    await solicitarLogout(cuerpo)
  } catch {
    // 4.2 — No bloquear limpieza local (red, abort, etc.).
  }
}
