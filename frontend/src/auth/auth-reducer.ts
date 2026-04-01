import type { UsuarioSesion } from '../types/auth'
import { fusionarUsuarioSesionConAccessToken } from './construir-usuario-sesion'

/**
 * Estado de sesión; única fuente junto a `sessionStorage` (`auth-storage.ts`).
 * “Sesión OK” en UI: `accessToken` no nulo/vacío → `isAuthenticated` en `useAuth()`.
 * En práctica el refresh y logout requieren `refreshToken`; la persistencia exige ambos tokens.
 */
export interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  /** UX (email); opcional. Ver {@link UsuarioSesion} en `types/auth.ts` (política paso 1.4). */
  usuario: UsuarioSesion | null
}

export const estadoInicialAuth: AuthState = {
  accessToken: null,
  refreshToken: null,
  usuario: null,
}

export type AuthAction =
  | {
      type: 'auth/establecerSesion'
      /** Login exitoso o primera carga con tokens; `usuario` opcional (recomendado `{ email }` desde el login). */
      payload: {
        accessToken: string
        refreshToken: string
        usuario?: UsuarioSesion | null
      }
    }
  | {
      type: 'auth/actualizarTokens'
      /** Refresh: solo nuevos tokens; **`usuario`** no se envía y se mantiene el del estado previo en el reducer. */
      payload: { accessToken: string; refreshToken: string }
    }
  | { type: 'auth/cerrarSesion' }

export const authReducer = (state: AuthState, action: AuthAction): AuthState => {
  switch (action.type) {
    case 'auth/establecerSesion':
      return {
        accessToken: action.payload.accessToken,
        refreshToken: action.payload.refreshToken,
        usuario: action.payload.usuario ?? null,
      }
    case 'auth/actualizarTokens': {
      // Fase 2.2 — mismo access token que `extraerClaimsAccesoDesdeJwtSinValidar` (login ya hizo lo propio).
      const usuarioFusionado = fusionarUsuarioSesionConAccessToken(
        state.usuario,
        action.payload.accessToken,
      )
      return {
        ...state,
        accessToken: action.payload.accessToken,
        refreshToken: action.payload.refreshToken,
        usuario: usuarioFusionado,
      }
    }
    case 'auth/cerrarSesion':
      return estadoInicialAuth
    default:
      return state
  }
}
