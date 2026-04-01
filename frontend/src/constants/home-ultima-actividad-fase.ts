/**
 * Última actividad — tarjeta opcional en la segunda fila de la home (`AppHomePage`).
 *
 * **Estado:** sin tarjeta en UI hasta contar con un contrato estable.
 *
 * **Por qué no usar APIs actuales para “últimos movimientos” sin diseño:**
 * - `GET /api/auditoria` exige rol administrador; no aplica al usuario estándar.
 * - `GET /api/tickets` devuelve el listado visible por rol, sin parámetros de orden/límite pensados
 *   para un feed de “última actividad”; llamarlo solo para home sería pesado y ambiguo.
 *
 * **Criterios para una fase posterior:** endpoint dedicado (p. ej. eventos recientes o tickets ordenados
 * por `actualizado_en` con `limit` pequeño), o extensión acordada de listados. Solo texto, listas cortas
 * o enlaces — sin gráficos.
 *
 * Para habilitar la tarjeta: importar `ULTIMA_ACTIVIDAD_HOME_HABILITADA` en `AppHomePage` y renderizar
 * una columna en la rejilla documentada allí.
 */
export const ULTIMA_ACTIVIDAD_HOME_HABILITADA = false as const
