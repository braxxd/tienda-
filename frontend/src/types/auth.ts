/**
 * Paso 3.2 — Contratos de autenticación alineados con el backend.
 * @see `backend/internal/handler/auth_handler.go` (`LoginInput`, `LoginResponse`, `RefreshInput`, `LogoutInput`).
 * Tabla de rutas HTTP (métodos, códigos, rate limit): README del frontend → **Contrato API de autenticación (backend)**.
 * Definición de sesión en cliente (`isAuthenticated`, tokens): README → **Definición de “sesión OK” en el cliente (F0.2)**.
 * Política de errores HTTP (login vs rutas con sesión): README → **Política de errores HTTP (F3 — paso 0.3)**.
 * **`UsuarioSesion`** y `establecerSesion`: README → **UsuarioSesion y `establecerSesion` (paso 1.4)**.
 */

/**
 * Identidad extraída del access JWT (`uid`, `rol` en JSON). **Fase 2.3 — modelo de claims en cliente.**
 * No incluye email: el JWT del backend no lo lleva; el email viene del login y se guarda aparte en {@link UsuarioSesion}.
 */
export interface ClaimsSesionCliente {
  usuarioId: string
  rol: string
}

/**
 * Sesión de usuario **enriquecida** para la UI: email (mínimo desde el formulario de login) + copia en caché de
 * {@link ClaimsSesionCliente} (`usuarioId`, `rol`). **No** sustituyen al backend como fuente de verdad.
 *
 * **Fase 2.3 — persistencia vs recálculo (evitar desincronización):**
 * - **Fuente de verdad para `usuarioId` y `rol`:** el payload del **access token actual** (decodificación en cliente, sin validar firma).
 * - **Qué se guarda en `sessionStorage`:** `accessToken`, `refreshToken` y este objeto `usuario` (email + último `usuarioId`/`rol` conocidos) para rehidratación rápida.
 * - **Reconciliación:** al **leer** la sesión persistida y al **rotar** tokens (`actualizarTokens`), se vuelve a aplicar
 *   `fusionarUsuarioSesionConAccessToken` para que `usuarioId`/`rol` **coincidan siempre** con el JWT guardado.
 *   El **email** no se recalcula desde el JWT (no existe en el token); solo se conserva el valor persistido.
 *
 * **Política (F3 — paso 1.4):**
 * - Se persisten **siempre** `accessToken` y `refreshToken`; **`usuario`** es opcional en **`establecerSesion`**.
 * - Tras **login** / **refresh**, ver `construir-usuario-sesion.ts`. Clave JSON del login: **`contraseña`**, nunca `password`.
 * - Rehidratación: ver `leerSesionPersistida` en `auth-storage.ts`.
 */
export interface UsuarioSesion {
  email: string
  /** Caché alineada al claim `uid`; debe coincidir con el access token vigente tras reconciliación. */
  usuarioId?: string
  /** Caché alineada al claim `rol` (`administrador` | `solicitante` | `imagen`). */
  rol?: string
}

/** `UsuarioSesion` con claims presentes (útil para UI que exige rol/id). */
export type UsuarioSesionEnriquecido = UsuarioSesion & ClaimsSesionCliente

/**
 * Body JSON de `POST /api/auth/login`.
 * Alineado a `handler.LoginInput` (`auth_handler.go`): `Email` → **`"email"`**, `Contraseña` → **`"contraseña"`** (mismas claves JSON que el backend).
 */
export interface LoginRequest {
  email: string
  contraseña: string
}

/**
 * Respuesta JSON de `POST /api/auth/login` y `POST /api/auth/refresh` (éxito **200**).
 * Alineado a `handler.LoginResponse`: `AccessToken` → **`"accessToken"`**, `RefreshToken` → **`"refreshToken"`**.
 */
export interface LoginResponse {
  accessToken: string
  refreshToken: string
}

/**
 * Body JSON de `POST /api/auth/refresh`.
 * Alineado a `handler.RefreshInput`: `RefreshToken` → **`"refreshToken"`**.
 */
export interface RefreshRequest {
  refreshToken: string
}

/**
 * Body JSON de `POST /api/auth/logout`.
 * Misma forma JSON que `RefreshInput`; alineado a `handler.LogoutInput`: `RefreshToken` → **`"refreshToken"`**.
 */
export interface LogoutRequest {
  refreshToken: string
}

/**
 * Tokens persistidos en cliente; mismos campos base que {@link LoginResponse}.
 *
 * **Política (F2.3+):**
 * - **Refresco principal:** ante **401** en peticiones autenticadas (refresh con `refreshToken`), sin depender de `exp`.
 * - **`accesoExpiraEnMs` (opcional):** timestamp en ms (`Date.now()`); útil para UX (“tu sesión caduca…”) o refresco **preventivo** si lo implementás.
 * - Si no tenés `accesoExpiraEnMs`, podés **derivar** el momento de expiración leyendo el claim `exp` del JWT de access con
 *   `extraerAccesoExpiraEnMsDesdeJwt` en `auth/jwt-exp.ts` — **sin validar firma** en el cliente (solo lectura de payload).
 */
export interface SesionTokens {
  accessToken: string
  refreshToken: string
  /** Epoch ms; opcional. Derivación alternativa: JWT `exp` vía `extraerAccesoExpiraEnMsDesdeJwt(accessToken)`. */
  accesoExpiraEnMs?: number
}
