import { apiRequest } from '../lib/api-client'
import type { LoginRequest } from '../types/auth'

/** Ruta del API (prefijo `/api`); con proxy de Vite el navegador pide el mismo origen que el front. */
export const RUTA_API_AUTH_LOGIN = '/api/auth/login' as const

/**
 * Paso **5.4** — `POST` **`RUTA_API_AUTH_LOGIN`** con **`apiRequest`**, cuerpo JSON **`LoginRequest`**
 * (`email`, `contraseña` — mismas claves que el backend). En DevTools → Network: método POST, URL que termina
 * en `/api/auth/login`, Request payload **JSON** con esas propiedades (no `password`).
 *
 * **Solo** `apiRequest` (sin `Authorization`). **No** usar `apiRequestAutenticado` — login público
 * (README «Login (API) — paso 2.1»).
 */
export const solicitarLogin = async (cuerpo: LoginRequest): Promise<Response> => {
  return apiRequest({
    path: RUTA_API_AUTH_LOGIN,
    method: 'POST',
    body: cuerpo,
  })
}
