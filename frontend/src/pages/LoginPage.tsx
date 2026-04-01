import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { useLocation, useNavigate, type Location } from 'react-router-dom'
import { solicitarLogin } from '../auth/ejecutar-login-api'
import { useAuth } from '../auth/auth-context'
import { construirUsuarioSesionDesdeAccessToken } from '../auth/construir-usuario-sesion'
import {
  esApiNetworkError,
  type ApiNetworkError,
} from '../lib/api-network-error'
import { parseApiError } from '../lib/parse-error-response'
import { ApiJsonParseError, parseJson } from '../lib/parse-json'
import type { LoginRequest, LoginResponse } from '../types/auth'

const inputBase =
  'mt-2 w-full rounded-lg border border-gray-300 px-4 py-3 text-base text-gray-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500'

/**
 * Paso 5.3 — Validación mínima local (sin red): no vacíos + formato de correo razonable.
 * No pretende ser RFC completo; evita envíos obvios a la API.
 */
const esEmailFormatoBasico = (valor: string): boolean => {
  const t = valor.trim()
  if (t === '') {
    return false
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)
}

/**
 * Paso 5.5 — Comprueba tokens no vacíos en runtime (cuerpo JSON inesperado).
 */
const esLoginResponseUtil = (data: LoginResponse): boolean =>
  typeof data.accessToken === 'string' &&
  data.accessToken !== '' &&
  typeof data.refreshToken === 'string' &&
  data.refreshToken !== ''

/** Estado que envía **`ProtectedLayout`** al mandar a `/login` (`state={{ from: location }}`). */
interface EstadoUbicacionLogin {
  from?: Location
}

const DESTINO_PREDETERMINADO_TRAS_LOGIN = '/app'

/**
 * Paso **5.6** — Tras login exitoso: destino por defecto **`/app`**; si hay **`location.state.from`**
 * (ruta protegida previa), restaurar deep link (`pathname` + `search` + `hash`). Evita `//` y `/login`.
 */
const resolverDestinoTrasLogin = (state: unknown): string => {
  if (state == null || typeof state !== 'object') {
    return DESTINO_PREDETERMINADO_TRAS_LOGIN
  }
  const from = (state as EstadoUbicacionLogin).from
  if (from == null || typeof from.pathname !== 'string') {
    return DESTINO_PREDETERMINADO_TRAS_LOGIN
  }
  const { pathname, search, hash } = from
  if (!pathname.startsWith('/') || pathname.startsWith('//')) {
    return DESTINO_PREDETERMINADO_TRAS_LOGIN
  }
  if (pathname === '/login') {
    return DESTINO_PREDETERMINADO_TRAS_LOGIN
  }
  return `${pathname}${search}${hash}`
}

/** Error en la tarjeta: **6.2** mensaje principal; **6.3** cuándo reintentar; **6.4** bloqueo del botón. */
interface ErrorLoginUi {
  principal: string
  secundario?: string
  /** Segundos para deshabilitar “Entrar” (derivado de `Retry-After`, con tope). */
  bloqueoEntrarSegundos?: number
}

/**
 * Paso **6.4** — Convierte **`retryAfterSeconds`** del parseo en segundos de bloqueo del botón (1…tope).
 * Valores fuera de rango → sin bloqueo automático (el usuario sigue el mensaje).
 */
const RETRY_AFTER_MAX_SEGUNDOS_BLOQUEO_ENTRAR = 900

const aplicarBloqueoEntrarDesdeRetry = (
  retryAfterSeconds: number | undefined,
): number | undefined => {
  if (retryAfterSeconds == null || !Number.isFinite(retryAfterSeconds)) {
    return undefined
  }
  const s = Math.floor(retryAfterSeconds)
  if (s < 1) {
    return undefined
  }
  return Math.min(s, RETRY_AFTER_MAX_SEGUNDOS_BLOQUEO_ENTRAR)
}

const normalizarTextoReintento = (s: string): string =>
  s.trim().toLowerCase().replace(/\s+/g, ' ')

/**
 * Paso **6.3** — **`mensajeReintento`** (p. ej. “Intentá de nuevo en …”) debajo del principal; no mostrarlo si ya
 * está contenido en el mensaje principal (evita duplicar la misma idea).
 */
const extraerSecundarioSinDuplicar = (
  principal: string,
  reintento: string | undefined,
): string | undefined => {
  if (reintento == null || reintento.trim() === '') {
    return undefined
  }
  const p = normalizarTextoReintento(principal)
  const r = normalizarTextoReintento(reintento)
  if (p === r || p.includes(r) || r.includes(p)) {
    return undefined
  }
  return reintento.trim()
}

/**
 * Paso **5.7** / **6.1** / **6.2** / **6.3** / **6.4** / **6.5** — Tras `!res.ok`, **una sola** llamada a
 * **`parseApiError(res)`** (no se usa **`res.json()`** aparte; el parser ya lee el cuerpo como mucho una vez).
 * **6.5:** sin JSON o sin campo **`error`** útil → fallback por status; **429** neutro + **`Retry-After`** en el mismo
 * resultado (`parse-error-response.ts`).
 */
const construirErrorHttpLogin = async (res: Response): Promise<ErrorLoginUi> => {
  const resultado = await parseApiError(res)
  const principal = resultado.mensaje
  const secundario = extraerSecundarioSinDuplicar(
    principal,
    resultado.mensajeReintento,
  )
  const bloqueoEntrarSegundos = aplicarBloqueoEntrarDesdeRetry(
    resultado.retryAfterSeconds,
  )
  return {
    principal,
    ...(secundario != null ? { secundario } : {}),
    ...(bloqueoEntrarSegundos != null
      ? { bloqueoEntrarSegundos }
      : {}),
  }
}

/**
 * Paso **5.8** — Transporte: **`ApiNetworkError`** (`reason` de `api-network-error.ts` / `api-client.ts`).
 * Textos separados para **timeout** (abort) vs **red**; **`unknown`** usa el mensaje del error o un fallback.
 * El **`catch`** del login siempre actualiza el error en UI (nunca se re-lanza: no pantalla en blanco).
 */
const mensajeErrorRedLogin = (err: ApiNetworkError): string => {
  switch (err.reason) {
    case 'timeout':
      return 'Se agotó el tiempo de espera. Verificá tu conexión e intentá de nuevo.'
    case 'network':
      return 'No hay conexión o el servidor no responde. Revisá tu red e intentá más tarde.'
    case 'unknown':
    default:
      return err.message.trim() !== ''
        ? err.message
        : 'Error de conexión. Intentá de nuevo.'
  }
}

/**
 * Login — paso 5.1–5.8 y **6.3–6.4**: errores HTTP, reintento y bloqueo anti-spam del botón Entrar.
 *
 * **Pitfall:** no llamar **`establecerSesion`** hasta validar **`res.ok`** y el cuerpo de éxito (solo tras **`parseJson`**).
 */
export const LoginPage = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { establecerSesion } = useAuth()
  const idBase = useId()
  const idEmail = `${idBase}-email`
  const idContraseña = `${idBase}-contraseña`
  const idError = `${idBase}-error`
  const idErrorSecundario = `${idBase}-error-reintento`

  const [email, setEmail] = useState('')
  const [contraseña, setContraseña] = useState('')
  const [errorUi, setErrorUi] = useState<ErrorLoginUi | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  /** Paso 6.4 — cuenta regresiva para deshabilitar Entrar tras `Retry-After` razonable. */
  const [segundosBloqueoEntrar, setSegundosBloqueoEntrar] = useState(0)
  /** Evita segundo `submit` antes de re-render (p. ej. Enter repetido); se alinea con `isSubmitting`. */
  const isSubmittingRef = useRef(false)

  useEffect(() => {
    if (segundosBloqueoEntrar <= 0) {
      return
    }
    const id = window.setTimeout(() => {
      setSegundosBloqueoEntrar((s) => Math.max(0, s - 1))
    }, 1000)
    return () => window.clearTimeout(id)
  }, [segundosBloqueoEntrar])

  const handleBlurEmail = () => {
    if (isSubmitting) {
      return
    }
    const emailLimpio = email.trim()
    if (emailLimpio === '') {
      return
    }
    if (!esEmailFormatoBasico(emailLimpio)) {
      setErrorUi({ principal: 'Ingresá un correo electrónico válido.' })
    }
  }

  const handleBlurContraseña = () => {
    if (isSubmitting) {
      return
    }
    if (contraseña === '') {
      setErrorUi({ principal: 'Ingresá tu contraseña.' })
    }
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isSubmittingRef.current) {
      return
    }
    if (segundosBloqueoEntrar > 0) {
      return
    }
    setErrorUi(null)
    const emailLimpio = email.trim()
    if (emailLimpio === '') {
      setErrorUi({ principal: 'Ingresá tu correo electrónico.' })
      return
    }
    if (!esEmailFormatoBasico(emailLimpio)) {
      setErrorUi({ principal: 'Ingresá un correo electrónico válido.' })
      return
    }
    if (contraseña === '') {
      setErrorUi({ principal: 'Ingresá tu contraseña.' })
      return
    }
    isSubmittingRef.current = true
    setIsSubmitting(true)
    try {
      const cuerpoLogin: LoginRequest = {
        email: emailLimpio,
        contraseña,
      }
      const res = await solicitarLogin(cuerpoLogin)
      if (!res.ok) {
        const ui = await construirErrorHttpLogin(res)
        setErrorUi(ui)
        if (ui.bloqueoEntrarSegundos != null) {
          setSegundosBloqueoEntrar(ui.bloqueoEntrarSegundos)
        } else {
          setSegundosBloqueoEntrar(0)
        }
        return
      }
      /**
       * Paso 5.5 — Éxito HTTP: `res.ok` → **`parseJson<LoginResponse>(res)`** → **`establecerSesion`**
       * con `accessToken`, `refreshToken` y **`usuario`** opcional (`{ email }` alineado al formulario).
       * `AuthProvider` persiste en **`sessionStorage`** (`guardarSesionEnSessionStorage`); tras el
       * re-render, **`isAuthenticated === true`** (`!!accessToken`).
       */
      const data = await parseJson<LoginResponse>(res)
      if (!esLoginResponseUtil(data)) {
        setSegundosBloqueoEntrar(0)
        setErrorUi({ principal: 'La respuesta del servidor no es válida.' })
        return
      }
      // Solo con respuesta OK + tokens válidos (evitar sesión con error HTTP o JSON inválido).
      establecerSesion({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        usuario: construirUsuarioSesionDesdeAccessToken(
          emailLimpio,
          data.accessToken,
        ),
      })
      setSegundosBloqueoEntrar(0)
      navigate(resolverDestinoTrasLogin(location.state), { replace: true })
    } catch (err) {
      if (esApiNetworkError(err)) {
        setSegundosBloqueoEntrar(0)
        setErrorUi({ principal: mensajeErrorRedLogin(err) })
        return
      }
      if (err instanceof ApiJsonParseError) {
        setSegundosBloqueoEntrar(0)
        setErrorUi({ principal: 'La respuesta del servidor no es válida.' })
        return
      }
      setSegundosBloqueoEntrar(0)
      setErrorUi({ principal: 'No se pudo completar el inicio de sesión.' })
    } finally {
      isSubmittingRef.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <div className="w-full max-w-2xl">
      <div className="rounded-xl border border-gray-200 bg-white p-8 shadow-md sm:p-10">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900">
          Iniciar sesión
        </h1>
        <p className="mt-2 text-base text-gray-600">
          Ingresá tus credenciales para acceder al sistema.
        </p>
        <form
          className="mt-8 space-y-5"
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          aria-describedby={
            errorUi != null
              ? errorUi.secundario != null
                ? `${idError} ${idErrorSecundario}`
                : idError
              : undefined
          }
          aria-busy={isSubmitting}
        >
          {errorUi != null ? (
            <div
              id={idError}
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800"
            >
              <p className="font-medium leading-snug">{errorUi.principal}</p>
              {errorUi.secundario != null ? (
                <p
                  id={idErrorSecundario}
                  className="mt-2 border-t border-red-200/80 pt-2 text-base font-normal leading-snug text-red-900/90"
                >
                  {errorUi.secundario}
                </p>
              ) : null}
            </div>
          ) : null}
          <div>
            <label
              htmlFor={idEmail}
              className="block text-base font-medium text-gray-700"
            >
              Correo electrónico
            </label>
            <input
              id={idEmail}
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              inputMode="email"
              required={false}
              value={email}
              onChange={(ev) => {
                setEmail(ev.target.value)
                if (errorUi != null) {
                  setErrorUi(null)
                  setSegundosBloqueoEntrar(0)
                }
              }}
              onBlur={handleBlurEmail}
              disabled={isSubmitting}
              className={inputBase}
            />
          </div>
          <div>
            <label
              htmlFor={idContraseña}
              className="block text-base font-medium text-gray-700"
            >
              Contraseña
            </label>
            <input
              id={idContraseña}
              name="contraseña"
              type="password"
              autoComplete="current-password"
              required={false}
              value={contraseña}
              onChange={(ev) => {
                setContraseña(ev.target.value)
                if (errorUi != null) {
                  setErrorUi(null)
                  setSegundosBloqueoEntrar(0)
                }
              }}
              onBlur={handleBlurContraseña}
              disabled={isSubmitting}
              className={inputBase}
            />
          </div>
          <button
            type="submit"
            disabled={isSubmitting || segundosBloqueoEntrar > 0}
            className="w-full rounded-lg bg-blue-600 px-4 py-3.5 text-base font-semibold text-white shadow-md transition hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-70"
            aria-busy={isSubmitting}
            aria-label={
              segundosBloqueoEntrar > 0
                ? `Reintentar inicio de sesión en ${segundosBloqueoEntrar} segundos`
                : isSubmitting
                  ? 'Enviando inicio de sesión'
                  : 'Entrar'
            }
          >
            {isSubmitting
              ? 'Entrando…'
              : segundosBloqueoEntrar > 0
                ? `Reintentá en ${segundosBloqueoEntrar}s`
                : 'Entrar'}
          </button>
        </form>
      </div>
    </div>
  )
}
