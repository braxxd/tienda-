import { useId } from 'react'
import { CLASE_SKELETON_PULSO_HOME } from '../constants/home-skeleton-pulso'
import {
  CLASE_BASE_KPI_HOME,
  CLASE_ETIQUETA_BASE_KPI_HOME,
  CLASE_NUMERO_KPI_HOME,
  CLASE_TEXTO_AUXILIAR_CRITICO_KPI_HOME,
  MAPA_CLASES_KPI_HOME,
  type SeveridadKpiSiPositivo,
  resolverVarianteKpiVisual,
} from './kpi-celda-home-variantes'

export type { SeveridadKpiSiPositivo } from './kpi-celda-home-variantes'

/**
 * Celda de KPI para la home (Fase 2.1–2.4): patrón único; clases en `kpi-celda-home-variantes.ts`.
 *
 * Contraste (Fase 2.3, objetivo WCAG AA ~4.5:1): ver comentarios históricos en el repo / métricas.
 */
export interface KpiCeldaHomeProps {
  /**
   * Conteo numérico. Con `cargando` o `valorPendiente` no se anuncia como dato hasta tener respuesta.
   */
  valor: number
  etiqueta: string
  /** Si el conteo es positivo: severidad alineada a `metricas-ticket-fase0.md` Fase 2.0. */
  severidadSiPositivo: SeveridadKpiSiPositivo
  /** Carga inicial: bloques tipo número + etiqueta (`aria-hidden` en el decorativo; el contenedor padre suele llevar `aria-busy`). */
  cargando?: boolean
  /** Sin datos válidos (p. ej. error): «—» y variante neutra. */
  valorPendiente?: boolean
}

/** Reloj — decorativo; variante atención. */
const IconoRelojDecorativo = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="h-5 w-5"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
)

/** Triángulo — decorativo; variante crítica. */
const IconoAlertaDecorativo = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="h-5 w-5"
  >
    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
    <path d="M12 9v4M12 17h.01" />
  </svg>
)

export const KpiCeldaHome = ({
  valor,
  etiqueta,
  severidadSiPositivo,
  cargando = false,
  valorPendiente = false,
}: KpiCeldaHomeProps) => {
  const idBase = useId()
  const idAlertaVisible = `${idBase}-alerta-critica`
  const valorVisual = cargando || valorPendiente ? 0 : valor
  const variante = resolverVarianteKpiVisual(valorVisual, severidadSiPositivo)
  const clases = MAPA_CLASES_KPI_HOME[variante]
  const mostrarIcono = variante !== 'neutral'
  const mostrarSrOnlyAtencion = variante === 'atencion'
  const mostrarTextoAuxiliarVisible = variante === 'critico'

  if (cargando) {
    const clasesNeutras = MAPA_CLASES_KPI_HOME.neutral
    return (
      <div
        className={`${CLASE_BASE_KPI_HOME} ${clasesNeutras.contenedor}`}
        role="presentation"
      >
        <div className="w-full" aria-hidden={true}>
          <div className="flex w-full items-center justify-start gap-2">
            <span
              className={`inline-block h-9 w-14 max-w-[min(100%,5rem)] shrink-0 ${CLASE_SKELETON_PULSO_HOME}`}
            />
          </div>
          <span
            className={`mt-1 block h-4 w-full max-w-[min(100%,11rem)] self-center sm:self-start ${CLASE_SKELETON_PULSO_HOME}`}
          />
        </div>
      </div>
    )
  }

  return (
    <div
      className={`${CLASE_BASE_KPI_HOME} ${clases.contenedor}`}
      role="group"
      aria-describedby={mostrarTextoAuxiliarVisible ? idAlertaVisible : undefined}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span className={CLASE_NUMERO_KPI_HOME}>
          {valorPendiente ? '—' : valor}
        </span>
        {mostrarIcono ? (
          <span className={`shrink-0 ${clases.icono}`} aria-hidden={true}>
            {variante === 'critico' ? <IconoAlertaDecorativo /> : <IconoRelojDecorativo />}
          </span>
        ) : null}
      </div>
      {mostrarSrOnlyAtencion ? (
        <span className="sr-only">Hay al menos un ticket en esta categoría; conviene revisarlo.</span>
      ) : null}
      <span
        className={`${CLASE_ETIQUETA_BASE_KPI_HOME} ${clases.etiqueta}`}
        title={etiqueta}
      >
        {etiqueta}
      </span>
      {mostrarTextoAuxiliarVisible ? (
        <p id={idAlertaVisible} className={CLASE_TEXTO_AUXILIAR_CRITICO_KPI_HOME}>
          Requiere atención
        </p>
      ) : null}
    </div>
  )
}

/** Alias opcional (Fase 2.4 — mismo componente). */
export const KpiCelda = KpiCeldaHome
