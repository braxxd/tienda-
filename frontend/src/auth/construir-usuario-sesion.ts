import type { UsuarioSesion } from '../types/auth'
import { extraerClaimsAccesoDesdeJwtSinValidar } from './jwt-exp'

/**
 * **Fase 2.2** — Construcción de `UsuarioSesion` a partir del access JWT (mismo patrón Base64 que `jwt-exp.ts`).
 * - **Login:** `LoginPage` llama a {@link construirUsuarioSesionDesdeAccessToken} con el `accessToken` recién emitido.
 * - **Refresh:** `fusionarUsuarioSesionConAccessToken` actualiza `usuarioId`/`rol` al rotar tokens (401, bootstrap).
 * Solo para UI; la seguridad la aplica el servidor en cada API.
 */

/** Tras login: email del formulario + claims `uid`/`rol` del access token (si el payload es legible). */
export const construirUsuarioSesionDesdeAccessToken = (
  email: string,
  accessToken: string,
): UsuarioSesion => {
  const claims = extraerClaimsAccesoDesdeJwtSinValidar(accessToken)
  if (claims == null) {
    return { email }
  }
  return {
    email,
    usuarioId: claims.usuarioId,
    rol: claims.rol,
  }
}

/** Tras refresh (o bootstrap con nuevo access): conserva email y reextrae `uid`/`rol` del nuevo access token. */
export const fusionarUsuarioSesionConAccessToken = (
  usuario: UsuarioSesion | null,
  accessToken: string,
): UsuarioSesion | null => {
  if (usuario == null) {
    return null
  }
  const claims = extraerClaimsAccesoDesdeJwtSinValidar(accessToken)
  if (claims == null) {
    return usuario
  }
  return {
    ...usuario,
    usuarioId: claims.usuarioId,
    rol: claims.rol,
  }
}
