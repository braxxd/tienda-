import type { LoginResponse } from '../types/auth'

/**
 * Paso 3.2 — **Single-flight** para `POST /api/auth/refresh` disparado desde **`apiRequestAutenticado`**
 * (`api-client.ts` → **`ejecutarRefreshSingleFlight`**).
 *
 * **Garantía:** varias peticiones autenticadas que reciben **401** al mismo tiempo comparten **una
 * sola** `Promise<LoginResponse | null>`; solo **una** ejecución de `operacion()` corre; el resto
 * hace `await` sobre la **misma** instancia y recibe el **mismo** resultado (tokens nuevos o `null`).
 * Tras **`finally`**, la variable global se limpia y un **nuevo** 401 en otra oleada puede lanzar otro
 * refresh (no queda cola bloqueada).
 *
 * La asignación **`promesaRefreshUnica = promesa.finally(...)`** es **síncrona** en el mismo tick que
 * `operacion()` — evita la ventana donde dos llamadas crearían dos refreshes en paralelo.
 *
 * **Paso 3.6 — Pitfall UX/backend:** sin cola, varios **`POST /api/auth/refresh`** concurrentes pueden
 * rotar o invalidar el **refresh** en el servidor más de una vez (según política del backend) y
 * empeorar el estado de sesión; **single-flight** garantiza **un** refresh por oleada.
 */
let promesaRefreshUnica: Promise<LoginResponse | null> | null = null

/**
 * Ejecuta `operacion` una sola vez mientras haya una promesa “en vuelo”; llamadas concurrentes
 * reciben la misma `Promise` (paso 3.2).
 */
export const ejecutarPromesaRefreshUnica = (
  operacion: () => Promise<LoginResponse | null>,
): Promise<LoginResponse | null> => {
  if (promesaRefreshUnica != null) {
    return promesaRefreshUnica
  }
  const promesa = operacion()
  promesaRefreshUnica = promesa.finally(() => {
    promesaRefreshUnica = null
  })
  return promesaRefreshUnica
}
