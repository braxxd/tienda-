/**
 * Manejadores registrados por la app (p. ej. `AuthProvider` + router) para refresh ante 401
 * y cierre de sesión si el refresh falla.
 */

export interface ManejadoresSesion401 {
  obtenerRefreshToken: () => string | null
  /**
   * Paso 3.3 — Tras **`POST /api/auth/refresh`** OK (`realizarRefreshHttp` en `api-client.ts`):
   * debe persistir los nuevos tokens en estado + **`sessionStorage`** (implementación típica:
   * **`actualizarTokens`** en `auth-context.tsx` vía **`RegistroManejadoresSesion401`**).
   */
  onTokensRefrescados: (accessToken: string, refreshToken: string) => void
  /**
   * Paso 3.5 — Refresh fallido (`null` desde **`ejecutarRefreshSingleFlight`**) o **segundo 401** tras
   * reintento: vaciar sesión y navegar a **`/login`**. Implementación típica: **`cerrarSesion`** +
   * **`navigate('/login', { replace: true })`** en **`RegistroManejadoresSesion401`**.
   */
  onSesionInvalida: () => void
}

let manejadores: ManejadoresSesion401 | null = null

export const registrarManejadoresSesion401 = (
  siguiente: ManejadoresSesion401 | null,
): void => {
  manejadores = siguiente
}

export const obtenerManejadoresSesion401 = (): ManejadoresSesion401 | null =>
  manejadores
