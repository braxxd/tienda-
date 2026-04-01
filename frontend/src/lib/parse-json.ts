/**
 * Paso 3.4 — Parseo seguro del cuerpo JSON de una `Response`.
 * El stream del cuerpo solo se puede leer **una vez**; si necesitáis error + éxito, usad `response.clone()`.
 */

/** Fallo al decodificar JSON (`response.json()` rechaza o cuerpo inválido). */
export class ApiJsonParseError extends Error {
  readonly causa?: unknown

  constructor(mensaje: string, causa?: unknown) {
    super(mensaje)
    this.name = 'ApiJsonParseError'
    this.causa = causa
  }
}

/**
 * Ejecuta `response.json()` y devuelve `unknown` (sin aserción de forma).
 * Envuelve fallos en {@link ApiJsonParseError}.
 */
export const parseJsonDesconocido = async (
  response: Response,
): Promise<unknown> => {
  try {
    return await response.json()
  } catch (err) {
    throw new ApiJsonParseError(
      'El cuerpo de la respuesta no es JSON válido',
      err,
    )
  }
}

/**
 * MVP: confía en el backend y devuelve el valor como `T`.
 * Para validar forma en runtime, pasad un segundo argumento `validar`.
 */
export async function parseJson<T>(response: Response): Promise<T>
export async function parseJson<T>(
  response: Response,
  validar: (data: unknown) => T,
): Promise<T>
export async function parseJson<T>(
  response: Response,
  validar?: (data: unknown) => T,
): Promise<T> {
  const data = await parseJsonDesconocido(response)
  if (validar !== undefined) {
    return validar(data)
  }
  return data as T
}
