import { useEffect, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { CLASE_SKELETON_PULSO_HOME } from '../constants/home-skeleton-pulso'
import { resolverMensajeErrorTickets } from '../lib/errores-tickets'
import { formatearFechaCorta } from '../lib/formatear-fecha-corta'
import { MENSAJE_FALLBACK_CARGAR_LISTADO } from '../lib/mensajes-fallback-ui'
import { obtenerAltasPorDiaTicketsHome } from '../lib/tickets-api'
import type { TicketAltasPorDiaResponse } from '../types/ticket-api'
import { CLASE_TARJETA_SECCION_HOME, CLASE_TITULO_TARJETA_SECCION_HOME } from './TarjetaSeccionHome'
import { GraficoBarrasAltasSvg } from './GraficoBarrasAltasSvg'

const tieneAlgunaAlta = (r: TicketAltasPorDiaResponse): boolean =>
  r.serie.some((p) => p.cantidad > 0)

const ordenarSeriePorFechaAsc = (
  serie: TicketAltasPorDiaResponse['serie'],
): TicketAltasPorDiaResponse['serie'] =>
  [...serie].sort((a, b) => a.fecha.localeCompare(b.fecha))

const normalizarSerieAltas = (
  serie: TicketAltasPorDiaResponse['serie'],
): TicketAltasPorDiaResponse['serie'] => {
  const serieOrdenada = ordenarSeriePorFechaAsc(serie)
  const acumulado = new Map<string, number>()
  serieOrdenada.forEach((fila) => {
    const cantidadActual = acumulado.get(fila.fecha) ?? 0
    acumulado.set(fila.fecha, cantidadActual + fila.cantidad)
  })
  return Array.from(acumulado.entries()).map(([fecha, cantidad]) => ({
    fecha,
    cantidad,
  }))
}

export const TarjetaAltasPorDiaHome = () => {
  const [estado, setEstado] = useState<
    | { tipo: 'cargando' }
    | { tipo: 'error'; mensaje: string }
    | { tipo: 'sinFilas'; meta: TicketAltasPorDiaResponse['meta'] }
    | { tipo: 'sinAltas'; meta: TicketAltasPorDiaResponse['meta'] }
    | { tipo: 'ok'; datos: TicketAltasPorDiaResponse }
  >({ tipo: 'cargando' })

  useEffect(() => {
    let cancelado = false
    const ejecutar = async (): Promise<void> => {
      setEstado({ tipo: 'cargando' })
      try {
        const datos = await obtenerAltasPorDiaTicketsHome()
        const serieNormalizada = normalizarSerieAltas(datos.serie)
        const datosNormalizados: TicketAltasPorDiaResponse = {
          ...datos,
          serie: serieNormalizada,
        }
        if (cancelado) {
          return
        }
        if (datosNormalizados.serie.length === 0) {
          setEstado({ tipo: 'sinFilas', meta: datosNormalizados.meta })
          return
        }
        if (!tieneAlgunaAlta(datosNormalizados)) {
          setEstado({ tipo: 'sinAltas', meta: datosNormalizados.meta })
          return
        }
        setEstado({ tipo: 'ok', datos: datosNormalizados })
      } catch (err) {
        if (cancelado) {
          return
        }
        setEstado({
          tipo: 'error',
          mensaje: resolverMensajeErrorTickets(err, MENSAJE_FALLBACK_CARGAR_LISTADO),
        })
      }
    }
    void ejecutar()
    return () => {
      cancelado = true
    }
  }, [])

  return (
    <section
      className="w-full min-w-0"
      aria-labelledby="app-home-altas-por-dia-titulo"
    >
      <div className={`${CLASE_TARJETA_SECCION_HOME}`}>
        <h2 id="app-home-altas-por-dia-titulo" className={CLASE_TITULO_TARJETA_SECCION_HOME}>
          Tickets nuevos por día
        </h2>
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-sm text-gray-600">
            Cantidad de tickets creados por día en la ventana indicada, según lo que podés ver en{' '}
            <span className="font-medium text-gray-800">Mis tickets</span> (misma regla que el listado).
          </p>
          {estado.tipo === 'cargando' ? (
            <div
              className={`h-48 w-full rounded-md ${CLASE_SKELETON_PULSO_HOME}`}
              aria-busy={true}
              aria-label="Cargando gráfico de altas por día"
            />
          ) : null}
          {estado.tipo === 'error' ? (
            <p role="alert" className="text-sm text-red-800">
              {estado.mensaje}
            </p>
          ) : null}
          {estado.tipo === 'sinAltas' ? (
            <p className="text-sm text-gray-800">
              No hubo tickets nuevos en el periodo del {estado.meta.desde} al {estado.meta.hasta} (
              {estado.meta.zonaHoraria}).
            </p>
          ) : null}
          {estado.tipo === 'sinFilas' ? (
            <p className="text-body text-foreground-secondary">
              No hay datos para el período seleccionado.
            </p>
          ) : null}
          {estado.tipo === 'ok' ? (
            <>
              <div className="min-w-0 overflow-x-auto rounded-md border border-gray-100 bg-gray-50/80 px-2 py-3">
                <GraficoBarrasAltasSvg puntos={estado.datos.serie} />
              </div>
              {(() => {
                const totalDias = estado.datos.serie.length
                const diasConActividad = estado.datos.serie.filter(
                  (fila) => fila.cantidad > 0,
                ).length
                const mostrarResumen =
                  diasConActividad > 0 && diasConActividad < totalDias
                if (!mostrarResumen) return null
                return (
                  <p className="text-caption text-foreground-secondary">
                    Solo hubo actividad en {diasConActividad}{' '}
                    {diasConActividad === 1 ? 'día' : 'días'}.
                  </p>
                )
              })()}
              <TablaAltasAccesible serie={estado.datos.serie} />
              <div className="flex items-center gap-2 text-caption text-foreground-secondary">
                <CalendarDays className="h-4 w-4 shrink-0" aria-hidden />
                <p>
                  Periodo:{' '}
                  <span title={estado.datos.meta.desde}>
                    {formatearFechaCorta(estado.datos.meta.desde)}
                  </span>{' '}
                  —{' '}
                  <span title={estado.datos.meta.hasta}>
                    {formatearFechaCorta(estado.datos.meta.hasta)}
                  </span>{' '}
                  ({estado.datos.meta.zonaHoraria}).
                </p>
              </div>
              </>
          ) : null}
        </div>
      </div>
    </section>
  )
}

const TablaAltasAccesible = ({
  serie,
}: {
  serie: TicketAltasPorDiaResponse['serie']
}) => (
  <div className="rounded-card border border-border bg-surface shadow-card">
    <div className="overflow-x-auto">
      <table className="w-full min-w-[280px] border-collapse text-sm text-gray-800">
        <caption className="sr-only">Tickets nuevos por día: fecha y cantidad</caption>
        <thead className="bg-surface-muted">
          <tr className="border-b border-border-subtle text-caption text-foreground-secondary">
            <th scope="col" className="px-3 py-2.5 text-left font-semibold">
              Fecha
            </th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold tabular-nums">
              Cantidad
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {serie.map((fila) => (
            <tr
              key={fila.fecha}
              className="odd:bg-surface even:bg-surface-muted/40 hover:bg-surface-muted transition-colors"
            >
              <td className="px-3 py-2.5 text-left" title={fila.fecha}>
                {formatearFechaCorta(fila.fecha)}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums">
                {fila.cantidad > 0 ? (
                  <span className="inline-flex rounded-full bg-primary-soft px-2 py-0.5 text-caption font-medium text-primary-soft-fg">
                    {fila.cantidad}
                  </span>
                ) : (
                  <span className="text-foreground-muted">{fila.cantidad}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
)
