/**
 * **Fase 2.2 — Decodificación en cliente (solo lectura de payload).
 *
 * Toda lectura del access token usa el mismo flujo: **`decodificarPayloadJwtBase64Url`** (segmento
 * medio del JWT, Base64URL → JSON), igual que para el claim **`exp`**.
 *
 * - **`extraerExpUnixDesdeJwtSinValidar` / `extraerAccesoExpiraEnMsDesdeJwt`** — caducidad (`exp`).
 * - **`extraerClaimsAccesoDesdeJwtSinValidar`** — devuelve {@link ClaimsSesionCliente} (UX / sesión enriquecida).
 *
 * **No** se verifica la firma en el navegador. Esto sirve **solo para UI** (textos, visibilidad, heurísticas).
 * **La autorización real** (quién puede qué recurso) **sigue en el servidor** en cada request con Bearer.
 * Un usuario no debe poder obtener privilegios manipulando el cliente: el backend valida el JWT y aplica reglas.
 */

import type { ClaimsSesionCliente } from '../types/auth'

/** Decodifica el payload (2.ª parte del JWT) sin validar firma. Compartido por `exp` y por `uid`/`rol`. */
function decodificarPayloadJwtBase64Url(jwt: string): Record<string, unknown> | null {
  try {
    const partes = jwt.split('.')
    if (partes.length < 2) {
      return null
    }
    const payloadBase64Url = partes[1]
    const base64 = payloadBase64Url.replace(/-/g, '+').replace(/_/g, '/')
    const relleno = (4 - (base64.length % 4)) % 4
    const base64Padded = base64 + '='.repeat(relleno)
    const binario = atob(base64Padded)
    const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0))
    const json = new TextDecoder().decode(bytes)
    return JSON.parse(json) as Record<string, unknown>
  } catch {
    return null
  }
}

/** `exp` en segundos Unix desde epoch; `null` si no hay JWT válido o sin `exp`. */
export const extraerExpUnixDesdeJwtSinValidar = (jwt: string): number | null => {
  const payload = decodificarPayloadJwtBase64Url(jwt)
  if (payload == null) {
    return null
  }
  const exp = payload.exp
  if (typeof exp !== 'number' || !Number.isFinite(exp)) {
    return null
  }
  return exp
}

/** Igual que {@link extraerExpUnixDesdeJwtSinValidar} pero en milisegundos (para comparar con `Date.now()`). */
export const extraerAccesoExpiraEnMsDesdeJwt = (accessToken: string): number | null => {
  const unixSeg = extraerExpUnixDesdeJwtSinValidar(accessToken)
  if (unixSeg == null) {
    return null
  }
  return unixSeg * 1000
}

/**
 * Lee `uid` y `rol` del payload **sin verificar firma** (solo UX).
 * Tras **login** y tras **refresh**, el access token nuevo debe pasarse por aquí vía `construir-usuario-sesion.ts`.
 * Backend: `middleware.go` / `auth_service.go` (`claimsAccessToken` / `claimsJWT`).
 */
export const extraerClaimsAccesoDesdeJwtSinValidar = (
  jwt: string,
): ClaimsSesionCliente | null => {
  const payload = decodificarPayloadJwtBase64Url(jwt)
  if (payload == null) {
    return null
  }
  const uid = payload.uid
  const rol = payload.rol
  if (typeof uid !== 'string' || uid === '') {
    return null
  }
  if (typeof rol !== 'string' || rol === '') {
    return null
  }
  return { usuarioId: uid, rol }
}
