/**
 * Base URL del API (VITE_API_BASE_URL).
 * Vacío: rutas relativas `/api/...` respecto al origen del front (proxy Vite en dev).
 * Con valor absoluto: sin barra final, para concatenar paths que empiezan por `/api`.
 */
export const getApiBaseUrl = (): string => {
  const raw = (import.meta.env.VITE_API_BASE_URL ?? '').trim()
  if (raw === '') {
    return ''
  }
  return raw.replace(/\/$/, '')
}

/**
 * Construye la URL absoluta o relativa del API: **`getApiBaseUrl()` + path** (paso 2.2).
 * `path` debe describir la ruta del backend con prefijo `/api` (p. ej. `/api/health`, `/api/auth/login`).
 * Se normaliza una sola barra entre base y path; no se genera `//` salvo la de `https://` en la base.
 */
export const joinApiPath = (path: string): string => {
  const sinBarrasIniciales = path.trim().replace(/^\/+/, '')
  if (sinBarrasIniciales === '') {
    throw new Error(
      'joinApiPath: path vacío; use una ruta con prefijo /api (p. ej. /api/health)',
    )
  }
  const pathNormalizado = `/${sinBarrasIniciales.replace(/\/+/g, '/')}`
  const base = getApiBaseUrl()
  if (base === '') {
    return pathNormalizado
  }
  return `${base}${pathNormalizado}`
}

/**
 * URL final del recurso: **`getApiBaseUrl()` + path** normalizado (p. ej. path `/api/health` → relativo `/api/health` o absoluta `https://host/api/health`).
 * Alias de `joinApiPath` (paso 2.2 — montar la URL de petición).
 */
export const buildApiUrl = joinApiPath
