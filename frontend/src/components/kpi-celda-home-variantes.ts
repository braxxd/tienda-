/**
 * Variantes visuales y clases Tailwind centralizadas para `KpiCeldaHome` (Fase 2.4).
 * La página solo pasa `valor`, `etiqueta` y `severidadSiPositivo`; la variante se deriva aquí.
 */

export type SeveridadKpiSiPositivo = 'atencion' | 'critico'

/** Variante de presentación una vez resueltos valor + severidad (Fase 0 / 2.0). */
export type VarianteKpiVisual = 'neutral' | 'atencion' | 'critico'

/**
 * Deriva la variante visual: conteo 0 → neutral; conteo positivo → atención o crítico según Fase 0.
 */
export const resolverVarianteKpiVisual = (
  valor: number,
  severidadSiPositivo: SeveridadKpiSiPositivo,
): VarianteKpiVisual => {
  if (valor === 0) {
    return 'neutral'
  }
  return severidadSiPositivo === 'critico' ? 'critico' : 'atencion'
}

/** Clases compartidas del contenedor (borde redondeado, padding, alineación). */
export const CLASE_BASE_KPI_HOME =
  'flex min-w-0 flex-col items-center rounded-lg border px-4 py-3 text-center sm:items-start sm:text-left'

/** Número: misma escala en toda la fila. */
export const CLASE_NUMERO_KPI_HOME = 'text-3xl font-bold tabular-nums text-gray-900'

/** Tipografía de etiqueta bajo el número (contraste por variante). */
export const CLASE_ETIQUETA_BASE_KPI_HOME =
  'mt-1 block w-full truncate text-sm leading-snug sm:max-w-none sm:overflow-visible sm:whitespace-normal'

/** Mapa: una fila de diseño por variante (fondo + borde + color de etiqueta + icono). */
export const MAPA_CLASES_KPI_HOME: Record<
  VarianteKpiVisual,
  {
    contenedor: string
    etiqueta: string
    icono: string
  }
> = {
  neutral: {
    contenedor: 'border-gray-200 bg-gray-50/90',
    etiqueta: 'text-gray-600',
    icono: '',
  },
  atencion: {
    contenedor: 'border-amber-200 bg-amber-50',
    etiqueta: 'text-gray-800',
    icono: 'text-amber-600',
  },
  critico: {
    contenedor: 'border-red-200 bg-red-50',
    etiqueta: 'text-gray-800',
    icono: 'text-red-600',
  },
}

/** Texto auxiliar visible solo en variante crítica (Fase 2.3). */
export const CLASE_TEXTO_AUXILIAR_CRITICO_KPI_HOME = 'mt-1 text-xs font-medium text-red-900'
