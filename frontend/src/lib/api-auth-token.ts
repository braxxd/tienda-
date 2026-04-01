/**
 * Paso 2.4 — Obtenedor del access token para **`apiRequestAutenticado`**: inyección centralizada de
 * `Authorization: Bearer` sin pasar el token en cada llamada. `AuthProvider` registra una función
 * que lee el token actual (p. ej. vía ref).
 */
let obtenedorAccessToken: () => string | null = () => null

/**
 * Debe llamarse desde `AuthProvider` (p. ej. en `useEffect`): enlaza el estado de sesión
 * con `apiRequestAutenticado` sin importar React en `api-client`.
 */
export const registrarObtenedorAccessTokenParaApi = (
  obtenedor: () => string | null,
): void => {
  obtenedorAccessToken = obtenedor
}

export const obtenerAccessTokenParaApi = (): string | null =>
  obtenedorAccessToken()
