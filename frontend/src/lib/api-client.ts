import { buildApiUrl } from '../config/api-base-url'
import {
  obtenerManejadoresSesion401,
  type ManejadoresSesion401,
} from './api-auth-401'
import { ejecutarPromesaRefreshUnica } from './api-auth-refresh-queue'
import { obtenerAccessTokenParaApi } from './api-auth-token'
import {
  esApiNetworkError,
  normalizarErrorRedFetch,
} from './api-network-error'
import { parseJson } from './parse-json'
import type { LoginResponse, RefreshRequest } from '../types/auth'

export {
  ApiNetworkError,
  esApiNetworkError,
  type ApiNetworkErrorReason,
} from './api-network-error'

export type ApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface ApiRequestInput {
  /** Ruta del API con prefijo `/api` (p. ej. `/api/health`, `/api/auth/login`). */
  path: string
  method: ApiMethod
  /** Cuerpo JSON (objeto serializable) o `FormData` para multipart. No usar a la vez que FormData con objeto mezclado. */
  body?: unknown
  /** Cabeceras adicionales (p. ej. `Authorization` se añade desde `accessToken`). */
  headers?: Record<string, string>
  /** Si está definido y no vacío: `Authorization: Bearer …`. `null`/`''` no envían cabecera. Para rutas con sesión, preferir **`apiRequestAutenticado`** (Bearer desde el contexto vía registro). */
  accessToken?: string | null
  /**
   * Tiempo máximo de espera (ms). Si se omite: JSON/GET **60s**; `FormData` **5 min** (subidas), alineado con `HTTP_READ_TIMEOUT` / `HTTP_WRITE_TIMEOUT` del backend (`backend/docs/despliegue.md`).
   */
  timeoutMs?: number
}

/** Paso 2.4 — GET/POST JSON cortos: rango orientativo 30–60 s; valor por defecto **60 s**. */
export const API_REQUEST_TIMEOUT_JSON_MS = 60_000

/** Paso 2.4 — Subida multipart (`FormData`): **5 min** (300 s), en la línea de los timeouts HTTP del backend (5 m predeterminados). */
export const API_REQUEST_TIMEOUT_ADJUNTO_MS = 5 * 60 * 1000

/**
 * Paso 2.4 — Petición HTTP con `Authorization: Bearer` tomado del obtenedor registrado por
 * `AuthProvider` (`registrarObtenedorAccessTokenParaApi`). No pasar `accessToken` en cada llamada.
 */
export type ApiRequestInputAutenticado = Omit<ApiRequestInput, 'accessToken'>

/**
 * Paso 3.1 — Detección: en **`apiRequestAutenticado`**, un **401** dispara refresh **solo** si `path`
 * **no** está en esta lista (login y refresh usan **`apiRequest`**; si alguien reutilizara esas rutas con
 * Bearer, un 401 aquí **no** encadenaría otro `POST /api/auth/refresh` y evitaría bucles).
 */
export const RUTAS_SIN_REFRESH_ANTE_401 = [
  '/api/auth/login',
  '/api/auth/refresh',
] as const

const conjuntoRutasSinRefreshAnte401 = new Set<string>(RUTAS_SIN_REFRESH_ANTE_401)

/** Paso 3.1 — `true` si esta ruta no debe disparar el flujo de refresh ante 401. */
const debeOmitirRefreshAnte401 = (path: string): boolean =>
  conjuntoRutasSinRefreshAnte401.has(path)

const resolverTimeoutMs = (input: ApiRequestInput): number => {
  if (input.timeoutMs != null) {
    return input.timeoutMs
  }
  if (input.body instanceof FormData) {
    return API_REQUEST_TIMEOUT_ADJUNTO_MS
  }
  return API_REQUEST_TIMEOUT_JSON_MS
}

/**
 * Paso 2.3 — Cabeceras por defecto según el tipo de `body`:
 * - JSON serializable (objeto, array, número, booleano, etc.): `Content-Type: application/json` + `JSON.stringify` (si no vino `Content-Type` en `headers`).
 * - `string`: cuerpo texto; `Content-Type` solo si falta.
 * - `FormData`: **no** fijar `Content-Type` (el navegador añade `multipart` + `boundary`); se elimina cualquier `Content-Type` heredado de `headers`.
 */
const armarCuerpoYPaso23Cabeceras = (
  body: unknown,
  headers: Headers,
): BodyInit | undefined => {
  if (body === undefined) {
    return undefined
  }
  if (body instanceof FormData) {
    headers.delete('Content-Type')
    return body
  }
  if (typeof body === 'string') {
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'text/plain;charset=utf-8')
    }
    return body
  }
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json; charset=utf-8')
  }
  return JSON.stringify(body)
}

/** Paso 2.3 — `Authorization: Bearer` si hay token no vacío. */
const aplicarBearerSiHayToken = (
  headers: Headers,
  accessToken: string | null | undefined,
): void => {
  if (accessToken == null || accessToken === '') {
    return
  }
  headers.set('Authorization', `Bearer ${accessToken}`)
}

/**
 * Paso 2.4 — Timeout con `AbortController`: `setTimeout` → `abort()`, `signal` en `fetch`, `clearTimeout` en `finally`.
 *
 * **Paso 2.5 (F1)** — Siempre devuelve **`Response`** (incluido `!ok` y 4xx/5xx). **No lanza** por error HTTP.
 * La capa superior comprueba `response.ok`; si falla, usar `extraerMensajeErrorApi` o `throwIfApiResponseNotOk` en `parse-error-response.ts`.
 *
 * **Paso 2.6** — Si `fetch` falla antes de `Response` (red, CORS, etc.) o por **abort** (timeout), lanza **`ApiNetworkError`** (`api-network-error.ts`) con `reason` `timeout` | `network` | `unknown`.
 *
 * `fetch` centralizado: URL vía `buildApiUrl`, cabeceras 2.3 y timeout según JSON vs `FormData` o `timeoutMs` explícito.
 */
export const apiRequest = async (
  input: ApiRequestInput,
): Promise<Response> => {
  const url = buildApiUrl(input.path)
  const headers = new Headers(input.headers ?? undefined)
  const body = armarCuerpoYPaso23Cabeceras(input.body, headers)
  aplicarBearerSiHayToken(headers, input.accessToken)
  const timeoutMs = resolverTimeoutMs(input)
  const controller = new AbortController()
  const timeoutId = globalThis.setTimeout(() => {
    controller.abort()
  }, timeoutMs)
  try {
    try {
      return await fetch(url, {
        method: input.method,
        headers,
        body,
        signal: controller.signal,
      })
    } catch (err) {
      return normalizarErrorRedFetch(err)
    }
  } finally {
    globalThis.clearTimeout(timeoutId)
  }
}

/**
 * `POST /api/auth/refresh` — **solo** `apiRequest` (sin `Authorization`). Uso: **bootstrap** y flujo **401**
 * (vía `realizarRefreshHttp` abajo). **No** `apiRequestAutenticado` — no entra en la cola “autenticado”.
 */
export const solicitarRefreshTokens = async (
  cuerpo: RefreshRequest,
): Promise<Response> => {
  return apiRequest({
    path: '/api/auth/refresh',
    method: 'POST',
    body: cuerpo,
  })
}

/**
 * Paso 3.3 — Si el refresh HTTP tiene éxito, llama **`onTokensRefrescados`** antes de devolver los datos
 * (el manejador actualiza React + `sessionStorage` vía **`actualizarTokens`**).
 */
const realizarRefreshHttp = async (
  manejadores: ManejadoresSesion401,
  cuerpo: RefreshRequest,
): Promise<LoginResponse | null> => {
  try {
    const res = await solicitarRefreshTokens(cuerpo)
    if (!res.ok) {
      return null
    }
    const data = await parseJson<LoginResponse>(res)
    manejadores.onTokensRefrescados(data.accessToken, data.refreshToken)
    return data
  } catch (err) {
    if (esApiNetworkError(err)) {
      return null
    }
    return null
  }
}

/**
 * Paso 3.2 — Envoltorio del refresh HTTP para **`apiRequestAutenticado`**: delega en
 * {@link ejecutarPromesaRefreshUnica} (`api-auth-refresh-queue.ts`) para que N peticiones con 401
 * concurrentes compartan **una** `Promise` de refresh y el mismo resultado.
 */
const ejecutarRefreshSingleFlight = (): Promise<LoginResponse | null> => {
  return ejecutarPromesaRefreshUnica(() => {
    const manejadores = obtenerManejadoresSesion401()
    if (manejadores == null) {
      return Promise.resolve(null)
    }
    const refreshToken = manejadores.obtenerRefreshToken()
    if (refreshToken == null || refreshToken === '') {
      return Promise.resolve(null)
    }
    const cuerpo: RefreshRequest = { refreshToken }
    return realizarRefreshHttp(manejadores, cuerpo)
  })
}

/**
 * Paso 2.4 — **`Authorization: Bearer`** con el access actual.
 * **Paso 3.1 — Detección:** si la primera respuesta es **401** y **`input.path`** no está en
 * **`RUTAS_SIN_REFRESH_ANTE_401`**, se ejecuta el flujo de refresh (**`ejecutarRefreshSingleFlight`**). Si está excluida,
 * se devuelve el **401** sin intentar refresh.
 * Tras la detección: **`POST /api/auth/refresh`** (paso **3.2** `ejecutarPromesaRefreshUnica`, `api-auth-refresh-queue.ts`), paso **3.3** persiste tokens, **paso 3.4** reintenta **una vez** con el access del **`LoginResponse`**.
 * **Paso 3.5 — Fallo:** refresh devuelve **`null`** (HTTP no OK, red, sin manejadores, etc.) **o** el
 * segundo `fetch` devuelve **401** → **`onSesionInvalida`** (cerrar sesión + **`/login`**). Ver **`RegistroManejadoresSesion401`**.
 * Login, refresh explícito y health: **`apiRequest`**.
 *
 * Errores en UI: **no** usar **`parseApiError`** / **`extraerMensajeErrorApi`** sobre un 401 “de access
 * vencido” — eso ya no llega al caller como fallo si el refresh funciona. Para la **`Response` final**
 * tras esta función, mensajes al usuario: **`extraerMensajeErrorApiTrasAutenticado`** o
 * **`throwIfApiResponseNotOkTrasAutenticado`** (`parse-error-response.ts`).
 */
export const apiRequestAutenticado = async (
  input: ApiRequestInputAutenticado,
): Promise<Response> => {
  const accessToken = obtenerAccessTokenParaApi()
  const res = await apiRequest({ ...input, accessToken })

  if (res.status !== 401 || debeOmitirRefreshAnte401(input.path)) {
    return res
  }

  const manejadores = obtenerManejadoresSesion401()
  if (manejadores == null) {
    return res
  }

  const tokens = await ejecutarRefreshSingleFlight()
  if (tokens == null) {
    // Paso 3.5 — Refresh fallido: sesión inválida; caller recibe el 401 original (`res`).
    manejadores.onSesionInvalida()
    return res
  }

  /**
   * Paso 3.4 — Un solo reintento; **`Authorization`** con **`tokens.accessToken`** del JSON de refresh.
   * No usar **`obtenerAccessTokenParaApi()`** aquí: **`actualizarTokens`** puede aún no haber hecho
   * re-render del provider — el obtenedor podría devolver el access **anterior** (stale).
   */
  const res2 = await apiRequest({
    ...input,
    accessToken: tokens.accessToken,
  })

  if (res2.status === 401) {
    // Paso 3.5 — Access nuevo rechazado (revocado, etc.): misma política que refresh fallido.
    manejadores.onSesionInvalida()
  }

  return res2
}
