/**
 * Paso 2.5 (F1) — **`apiRequest` siempre devuelve `Response`**; no lanza por `!response.ok`.
 * Tras cada petición, el caller debe:
 * - si `response.ok` → `json()` / `blob()` / etc. según el caso;
 * - si no → **`parseApiError`** / … (4.1 JSON; 4.2 `Retry-After`; 4.3 429 + `mensajeReintento`; 4.4 **`FALLBACK_ERROR_API_POR_STATUS`** si no hay JSON o falla el parse).
 * Los fallos de **red / timeout** antes de `Response` son **`ApiNetworkError`** (paso 2.6, `api-client`), no este módulo.
 *
 * **401 y autenticación (no mezclar capas):** el **access vencido** se gestiona en **`apiRequestAutenticado`**
 * (refresh + reintento) **antes** de que el usuario vea error. **`parseApiError`** sirve para un **401 ya
 * definitivo** (p. ej. login con **`apiRequest`**, o mensaje del backend). Tras **`apiRequestAutenticado`**,
 * para errores en pantalla usar **`extraerMensajeErrorApiTrasAutenticado`** — omite mensaje UI en **401**
 * (sesión ya cerrada / redirección o no mostrar “credenciales” genérico en ese flujo).
 *
 * **Política F3 (0.3):** README → **Cliente HTTP** → **Política de errores HTTP (F3 — paso 0.3)**.
 * **Paso 2.4 (README):** **Resto de API con sesión** — mismo pitfall en una sección dedicada.
 * **Paso 3.6 (README):** **UX de error** — **`extraerMensajeErrorApiTrasAutenticado`** / **`throwIfApiResponseNotOkTrasAutenticado`**;
 * pitfall refresh concurrente → cola paso 3.2.
 */

/**
 * Paso 3.1 — Contrato JSON de error del backend (`handler.ErrorResponse`): `error` + `codigo` HTTP.
 * Alineado con `ErrorResponse` del backend (`internal/handler/response.go`).
 */
export interface CuerpoErrorApi {
  error: string
  codigo: number
}

/**
 * Interpreta un valor JSON ya decodificado y devuelve campos válidos de {@link CuerpoErrorApi} (parcial si faltan claves).
 * Rechaza tipos incorrectos (`codigo` no numérico, etc.).
 */
export const parsearCuerpoErrorApi = (
  value: unknown,
): Partial<CuerpoErrorApi> | null => {
  if (value === null || typeof value !== 'object') {
    return null
  }
  const o = value as Record<string, unknown>
  const resultado: Partial<CuerpoErrorApi> = {}
  if (typeof o.error === 'string') {
    resultado.error = o.error
  }
  if (typeof o.codigo === 'number' && Number.isFinite(o.codigo)) {
    resultado.codigo = o.codigo
  }
  if (Object.keys(resultado).length === 0) {
    return null
  }
  return resultado
}

/** Cabecera `Content-Type` indica JSON (`application/json`, `application/problem+json`, etc.). */
const esRespuestaJsonPorContentType = (contentType: string | null): boolean => {
  if (contentType == null || contentType === '') {
    return false
  }
  return contentType.toLowerCase().includes('json')
}

/**
 * Paso 4.4 — Mensajes genéricos cuando **no** hay JSON usable (`Content-Type` no JSON, `response.json()` falla,
 * o JSON sin `error` no vacío). Incluye 400, 409, 413; cualquier **5xx** usa el mismo texto que 500.
 */
export const FALLBACK_ERROR_API_POR_STATUS = {
  400: 'datos de la solicitud no válidos',
  /** 401 definitivo (login, o backend); no el 401 absorbido por refresh en `apiRequestAutenticado`. */
  401: 'credenciales inválidas o sesión no válida',
  403: 'no tenés permiso para esta acción',
  404: 'recurso no encontrado',
  409: 'conflicto con el estado actual del recurso',
  413: 'el contenido enviado es demasiado grande',
  429: 'demasiados intentos. probá más tarde.',
  500: 'error interno del servidor',
} as const

export type CodigoHttpConFallbackErrorApi = keyof typeof FALLBACK_ERROR_API_POR_STATUS

/** Resuelve mensaje de fallback según `status` (mapa + rango 5xx + predeterminado). */
export const resolverMensajeFallbackErrorApi = (status: number): string => {
  if (status in FALLBACK_ERROR_API_POR_STATUS) {
    return FALLBACK_ERROR_API_POR_STATUS[status as CodigoHttpConFallbackErrorApi]
  }
  if (status >= 500) {
    return FALLBACK_ERROR_API_POR_STATUS[500]
  }
  return 'entrada inválida'
}

/**
 * Etiqueta corta para la UI según código HTTP; se combina con el mensaje que devuelve la API en
 * {@link formatearMensajeErrorHttpAmigable}.
 */
const ETIQUETA_AMIGABLE_UI_POR_STATUS: Partial<Record<number, string>> = {
  400: 'Solicitud incorrecta',
  401: 'Sesión no válida',
  403: 'Sin permiso',
  404: 'No encontrado',
  409: 'Conflicto de estado',
  413: 'Contenido demasiado grande',
  500: 'Error del servidor',
}

/**
 * Mensaje listo para mostrar al usuario: etiqueta amigable por código + detalle del cuerpo de error
 * cuando la API lo envía (y no es solo el fallback genérico duplicado).
 */
export const formatearMensajeErrorHttpAmigable = (
  status: number,
  mensajeDesdeApi: string,
): string => {
  const etiqueta =
    ETIQUETA_AMIGABLE_UI_POR_STATUS[status] ??
    (status >= 500 ? ETIQUETA_AMIGABLE_UI_POR_STATUS[500] : 'No se pudo completar la operación')
  const fallbackParser = resolverMensajeFallbackErrorApi(status)
  const detalle = mensajeDesdeApi.trim()
  if (detalle === '') {
    return `${etiqueta}.`
  }
  if (detalle === fallbackParser) {
    return `${etiqueta}.`
  }
  return `${etiqueta}. ${detalle}`
}

/**
 * Paso 4.2 — Cabecera `Retry-After` ([RFC 7231](https://datatracker.ietf.org/doc/html/rfc7231#section-7.1.3)):
 * delta-seconds (entero, caso del backend Go) o fecha HTTP. Devuelve **segundos** hasta reintentar;
 * si no se puede interpretar como número válido, `undefined`.
 */
export const parsearRetryAfterSeconds = (
  cabecera: string | null,
): number | undefined => {
  if (cabecera == null) {
    return undefined
  }
  const s = cabecera.trim()
  if (s === '') {
    return undefined
  }
  if (/^\d+$/.test(s)) {
    const n = Number(s)
    if (!Number.isFinite(n)) {
      return undefined
    }
    return n
  }
  const ms = Date.parse(s)
  if (Number.isNaN(ms)) {
    return undefined
  }
  return Math.max(0, Math.ceil((ms - Date.now()) / 1000))
}

/**
 * Paso 4.3 — Texto UX opcional si hay `retryAfterSeconds` (login 429 u otros).
 * Si `segundos` > 60 se expresa en minutos (redondeo hacia arriba); si no, en segundos.
 */
export const formatearMensajeReintentoRetry = (segundos: number): string => {
  if (!Number.isFinite(segundos) || segundos <= 0) {
    return 'Intentá de nuevo en un momento.'
  }
  if (segundos <= 60) {
    if (segundos === 1) {
      return 'Intentá de nuevo en 1 segundo.'
    }
    return `Intentá de nuevo en ${Math.round(segundos)} segundos.`
  }
  const minutos = Math.ceil(segundos / 60)
  if (minutos === 1) {
    return 'Intentá de nuevo en 1 minuto.'
  }
  return `Intentá de nuevo en ${minutos} minutos.`
}

const enriquecerConRetryAfter = (
  response: Response,
  base: Omit<ResultadoParseApiError, 'retryAfterSeconds' | 'mensajeReintento'>,
): ResultadoParseApiError => {
  const retryAfterSeconds = parsearRetryAfterSeconds(
    response.headers.get('Retry-After'),
  )
  if (retryAfterSeconds === undefined) {
    return base
  }
  return {
    ...base,
    retryAfterSeconds,
    mensajeReintento: formatearMensajeReintentoRetry(retryAfterSeconds),
  }
}

/** Resultado de {@link parseApiError}: mensaje de UI, opcionales retry y cuerpo parseado. */
export interface ResultadoParseApiError {
  mensaje: string
  /** `codigo` del cuerpo (`ErrorResponse`) cuando viene en el JSON. */
  codigo?: number
  /** Segundos hasta reintentar (cabecera `Retry-After`). */
  retryAfterSeconds?: number
  /** UX opcional: “Intentá de nuevo en …” si hubo `retryAfterSeconds`. */
  mensajeReintento?: string
  /** Campos reconocidos del JSON para `ApiHttpError` / trazas. */
  cuerpoParseado?: Partial<CuerpoErrorApi>
  /**
   * Validación por campo: `details[]` o mapa `errors` en el JSON de error (si el backend los envía).
   */
  detallesPorCampo?: Record<string, string>
}

const acumularDetalleCampo = (
  buckets: Record<string, string[]>,
  campo: string,
  texto: string,
): void => {
  const c = campo.trim()
  const t = texto.trim()
  if (c === '' || t === '') {
    return
  }
  if (buckets[c] == null) {
    buckets[c] = []
  }
  buckets[c].push(t)
}

/**
 * Extrae mensajes por campo desde cuerpos de error comunes:
 * - `details`: `[{ field, message }]` o `[{ path, msg }]`
 * - `errors`: `{ campo: string | string[] }`
 */
export const parsearDetallesValidacionDesdeJsonError = (
  raw: unknown,
): Record<string, string> | undefined => {
  if (raw === null || typeof raw !== 'object') {
    return undefined
  }
  const o = raw as Record<string, unknown>
  const buckets: Record<string, string[]> = {}
  const detalles = o.details
  if (Array.isArray(detalles)) {
    for (const item of detalles) {
      if (item === null || typeof item !== 'object') {
        continue
      }
      const d = item as Record<string, unknown>
      let campo = ''
      if (typeof d.field === 'string') {
        campo = d.field
      } else if (typeof d.path === 'string') {
        campo = d.path.replace(/^\//, '').replace(/\//g, '.')
      }
      let msg = ''
      if (typeof d.message === 'string') {
        msg = d.message
      } else if (typeof d.msg === 'string') {
        msg = d.msg
      } else if (typeof d.error === 'string') {
        msg = d.error
      }
      acumularDetalleCampo(buckets, campo, msg)
    }
  }
  const errores = o.errors
  if (errores != null && typeof errores === 'object' && !Array.isArray(errores)) {
    for (const [clave, val] of Object.entries(
      errores as Record<string, unknown>,
    )) {
      if (typeof val === 'string') {
        acumularDetalleCampo(buckets, clave, val)
      } else if (Array.isArray(val)) {
        for (const v of val) {
          if (typeof v === 'string') {
            acumularDetalleCampo(buckets, clave, v)
          }
        }
      }
    }
  }
  const claves = Object.keys(buckets)
  if (claves.length === 0) {
    return undefined
  }
  const salida: Record<string, string> = {}
  for (const k of claves) {
    salida[k] = buckets[k].join(' ')
  }
  return salida
}

/**
 * Paso 4.1 — Interpreta errores HTTP con cuerpo JSON estándar (`error` + `codigo`).
 * 1. Solo se llama a `response.json()` si `Content-Type` sugiere JSON.
 * 2. Si `data.error` es string no vacío (tras trim), es el mensaje principal.
 * 3. Si en el JSON existe `data.codigo` numérico, se expone como `codigo` y en `cuerpoParseado`.
 * Paso 4.2 — `Retry-After` → `retryAfterSeconds` cuando el parseo produce número.
 * Paso 4.3 — 429: sin texto en cuerpo, fallback neutro (rate limit); con `retryAfterSeconds`, ver **`mensajeReintento`**.
 * Si no hay JSON o no hay mensaje en cuerpo, se usa {@link resolverMensajeFallbackErrorApi} (paso 4.4).
 *
 * **No** usar para el 401 “transparente” de token vencido: eso lo resuelve **`apiRequestAutenticado`** antes.
 *
 * **Paso 6.5 — Caso sin JSON / cuerpo no usable:** si **`Content-Type`** no indica JSON, **no** se llama a
 * **`response.json()`**; el mensaje es **{@link resolverMensajeFallbackErrorApi}** (p. ej. **429** → texto neutro en
 * {@link FALLBACK_ERROR_API_POR_STATUS}). Con cabecera **`Retry-After`**, **`enriquecerConRetryAfter`** (interna) añade
 * **`mensajeReintento`** sin depender del cuerpo. Si **`json()`** falla o el JSON no trae **`error`** útil, mismo
 * fallback por status. **Pitfall:** el stream del cuerpo solo se consume **una** vez aquí; si otra capa necesitara
 * leer el mismo **`Response`** en paralelo, habría que **`response.clone()`** **antes** del primer **`json()`** —
 * los callers (p. ej. login) deben limitarse a **una** invocación de **`parseApiError`** por respuesta fallida.
 */
export const parseApiError = async (
  response: Response,
): Promise<ResultadoParseApiError> => {
  if (!esRespuestaJsonPorContentType(response.headers.get('Content-Type'))) {
    return enriquecerConRetryAfter(response, {
      mensaje: resolverMensajeFallbackErrorApi(response.status),
    })
  }
  try {
    const raw: unknown = await response.json()
    const detallesPorCampo = parsearDetallesValidacionDesdeJsonError(raw)
    const extrasDetalles =
      detallesPorCampo != null && Object.keys(detallesPorCampo).length > 0
        ? { detallesPorCampo }
        : {}
    const data = parsearCuerpoErrorApi(raw)
    const cuerpoParseado = data ?? undefined
    const codigo = data?.codigo !== undefined ? data.codigo : undefined
    const errorTexto = data?.error?.trim() ?? ''
    if (errorTexto.length > 0) {
      return enriquecerConRetryAfter(response, {
        mensaje: errorTexto,
        codigo,
        cuerpoParseado,
        ...extrasDetalles,
      })
    }
    return enriquecerConRetryAfter(response, {
      mensaje: resolverMensajeFallbackErrorApi(response.status),
      codigo,
      cuerpoParseado,
      ...extrasDetalles,
    })
  } catch {
    return enriquecerConRetryAfter(response, {
      mensaje: resolverMensajeFallbackErrorApi(response.status),
    })
  }
}

/**
 * Error HTTP opcional cuando la capa superior decide lanzar tras `!response.ok`.
 * `apiRequest` no lo usa; sirve para `catch (e) { if (e instanceof ApiHttpError) … }`.
 */
export class ApiHttpError extends Error {
  readonly status: number
  readonly bodyText?: string
  readonly parsedBody?: Partial<CuerpoErrorApi>
  /** Paso 4.2 — desde cabecera `Retry-After` si estaba presente y fue parseable. */
  readonly retryAfterSeconds?: number
  /** Paso 4.3 — texto UX opcional (reintento), si hubo `retryAfterSeconds`. */
  readonly mensajeReintento?: string
  /** Validación por campo si el JSON de error la trae (`parseApiError`). */
  readonly detallesPorCampo?: Record<string, string>

  constructor(
    message: string,
    init: {
      status: number
      bodyText?: string
      parsedBody?: Partial<CuerpoErrorApi>
      retryAfterSeconds?: number
      mensajeReintento?: string
      detallesPorCampo?: Record<string, string>
    },
  ) {
    super(message)
    this.name = 'ApiHttpError'
    this.status = init.status
    this.bodyText = init.bodyText
    this.parsedBody = init.parsedBody
    this.retryAfterSeconds = init.retryAfterSeconds
    this.mensajeReintento = init.mensajeReintento
    this.detallesPorCampo = init.detallesPorCampo
  }
}

/**
 * Devuelve solo el mensaje de usuario; usa internamente {@link parseApiError} (paso 4.1).
 * Solo llamar con respuestas **no OK** (o clonar `Response` si hace falta leer el cuerpo más de una vez).
 * Para **login** u otras rutas **sin** refresh automático. Tras **`apiRequestAutenticado`**, preferir
 * {@link extraerMensajeErrorApiTrasAutenticado}.
 */
export async function extraerMensajeErrorApi(response: Response): Promise<string> {
  const { mensaje } = await parseApiError(response)
  return mensaje
}

/**
 * Paso 3.6 — Mensaje de error para UI **después** de **`apiRequestAutenticado`**: no usar el fallback
 * “credenciales inválidas…” de **`FALLBACK_ERROR_API_POR_STATUS[401]`** / **`parseApiError`** cuando la
 * sesión ya se cerró o se redirige a login. Si la **respuesta final** es **401**, devuelve **`null`**.
 * Otros códigos delegan en {@link parseApiError}.
 */
export async function extraerMensajeErrorApiTrasAutenticado(
  response: Response,
): Promise<string | null> {
  if (response.ok) {
    return null
  }
  if (response.status === 401) {
    return null
  }
  const { mensaje } = await parseApiError(response)
  return mensaje
}

/**
 * Igual que {@link extraerMensajeErrorApiTrasAutenticado}, pero devuelve el resultado completo
 * de {@link parseApiError} (incluye `detallesPorCampo` si el JSON los trae).
 */
export async function extraerResultadoErrorApiTrasAutenticado(
  response: Response,
): Promise<ResultadoParseApiError | null> {
  if (response.ok) {
    return null
  }
  if (response.status === 401) {
    return null
  }
  return parseApiError(response)
}

/**
 * Si `response.ok` no hace nada; si no, lanza **`ApiHttpError`** con mensaje del parser (paso 3.x amplía 429 / `Retry-After`).
 * Útil cuando queréis política “lanzar” sin meterla dentro de `apiRequest`.
 * Tras **`apiRequestAutenticado`**, un **401** definitivo suele ir con cierre de sesión; para no lanzar
 * mensaje de **`parseApiError`** en ese caso, usar **`throwIfApiResponseNotOkTrasAutenticado`**.
 */
export const throwIfApiResponseNotOk = async (
  response: Response,
): Promise<void> => {
  if (response.ok) {
    return
  }
  const {
    mensaje,
    cuerpoParseado,
    retryAfterSeconds,
    mensajeReintento,
    detallesPorCampo,
  } = await parseApiError(response)
  throw new ApiHttpError(mensaje, {
    status: response.status,
    parsedBody: cuerpoParseado,
    retryAfterSeconds,
    mensajeReintento,
    detallesPorCampo,
  })
}

/**
 * Paso 3.6 — Tras **`apiRequestAutenticado`**: no lanza **`ApiHttpError`** por **401** (evita mensaje
 * genérico de credenciales cuando aplica cierre de sesión / login); otros códigos igual que
 * {@link throwIfApiResponseNotOk}.
 */
export const throwIfApiResponseNotOkTrasAutenticado = async (
  response: Response,
): Promise<void> => {
  if (response.ok) {
    return
  }
  if (response.status === 401) {
    return
  }
  await throwIfApiResponseNotOk(response)
}
