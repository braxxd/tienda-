import type { TicketAltasPorDiaPunto } from '../types/ticket-api'

const formatearEtiquetaDia = (isoFecha: string): string => {
  const partes = isoFecha.split('-')
  if (partes.length !== 3) {
    return isoFecha
  }
  const [, mes, dia] = partes
  return `${dia}/${mes}`
}

export interface GraficoBarrasAltasSvgProps {
  puntos: TicketAltasPorDiaPunto[]
}

const LINEAS_REJILLA_H = 4
const ALTO_MARCADOR_CERO = 2
/** Opacidad del trazo para no competir con las barras (rejilla horizontal). */
const OPACIDAD_REJILLA_HORIZONTAL = 0.38
/** Rejilla vertical opcional, más tenue que la horizontal. */
const OPACIDAD_REJILLA_VERTICAL = 0.22
/** Línea base del eje Y (área del gráfico). */
const OPACIDAD_LINEA_BASE = 0.78

/**
 * Barras mejoradas (SVG): rejilla alineada al eje Y, eje base, marcador fino para cantidad 0.
 * Complementa la tabla accesible; `aria-hidden` en el SVG.
 */
export const GraficoBarrasAltasSvg = ({ puntos }: GraficoBarrasAltasSvgProps) => {
  if (puntos.length === 0) {
    return null
  }

  const max = Math.max(1, ...puntos.map((p) => p.cantidad))
  const n = puntos.length
  const vbW = 400
  const vbH = 180
  const padL = 36
  const padR = 12
  const padT = 16
  const padB = 38
  const chartW = vbW - padL - padR
  const chartH = vbH - padT - padB
  const baselineY = padT + chartH
  const slot = chartW / n
  const barW = Math.max(8, slot * 0.55)

  return (
    <svg
      className="h-auto w-full max-h-[220px] text-primary"
      viewBox={`0 0 ${vbW} ${vbH}`}
      aria-hidden={true}
      focusable={false}
    >
      <g className="pointer-events-none">
        {/* Horizontales: mismo rango Y que el área del gráfico [padT, baselineY], sin la base */}
        {Array.from({ length: LINEAS_REJILLA_H }, (_, i) => {
          const y = padT + (chartH * i) / LINEAS_REJILLA_H
          return (
            <line
              key={`rejilla-h-${String(i)}`}
              x1={padL}
              x2={padL + chartW}
              y1={y}
              y2={y}
              className="stroke-border-subtle"
              strokeOpacity={OPACIDAD_REJILLA_HORIZONTAL}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          )
        })}
        {/* Línea base: más legible que la rejilla, sin opacidad tan baja */}
        <line
          x1={padL}
          x2={padL + chartW}
          y1={baselineY}
          y2={baselineY}
          className="stroke-border"
          strokeOpacity={OPACIDAD_LINEA_BASE}
          strokeWidth={1.25}
          vectorEffect="non-scaling-stroke"
        />
        {/* Verticales opcionales: límites de categoría (día), alineadas al ancho de slot */}
        {Array.from({ length: n + 1 }, (_, j) => {
          const x = padL + j * slot
          return (
            <line
              key={`rejilla-v-${String(j)}`}
              x1={x}
              x2={x}
              y1={padT}
              y2={baselineY}
              className="stroke-border-subtle"
              strokeOpacity={OPACIDAD_REJILLA_VERTICAL}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          )
        })}
      </g>

      {puntos.map((p, i) => {
        const hRaw = (p.cantidad / max) * chartH
        const xCenter = padL + slot * i + slot / 2
        const x = xCenter - barW / 2
        if (p.cantidad <= 0) {
          return (
            <g key={p.fecha}>
              <rect
                x={x}
                y={baselineY - ALTO_MARCADOR_CERO}
                width={barW}
                height={ALTO_MARCADOR_CERO}
                className="fill-foreground-muted/35"
                rx={1}
              />
              <text
                x={xCenter}
                y={vbH - 8}
                textAnchor="middle"
                className="fill-foreground-secondary text-[10px] font-sans"
              >
                {formatearEtiquetaDia(p.fecha)}
              </text>
            </g>
          )
        }
        const h = Math.max(hRaw, 1)
        const y = baselineY - h
        return (
          <g key={p.fecha}>
            <rect
              x={x}
              y={y}
              width={barW}
              height={h}
              className="fill-current"
              rx={2}
            />
            <text
              x={xCenter}
              y={vbH - 8}
              textAnchor="middle"
              className="fill-foreground-secondary text-[10px] font-sans"
            >
              {formatearEtiquetaDia(p.fecha)}
            </text>
            <text
              x={xCenter}
              y={y - 4}
              textAnchor="middle"
              className="fill-foreground text-[11px] font-semibold font-sans tabular-nums"
            >
              {p.cantidad}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
