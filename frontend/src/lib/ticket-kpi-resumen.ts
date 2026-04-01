/**
 * Conteos KPI de la home alineados a `backend/internal/domain` y
 * `backend/docs/metricas-ticket-fase0.md` (umbrales 5 y 7 días en duración 24h).
 */
import type { EstadoTicket, Ticket } from '../types/ticket'

/** Igual que `domain.DiasProximoVencerMinimo`. */
export const DIAS_PROXIMO_VENCER_MINIMO_KPI = 5 as const

/** Igual que `domain.DiasVencidoProxy`. */
export const DIAS_VENCIDO_PROXY_KPI = 7 as const

const MS_POR_DIA = 24 * 60 * 60 * 1000

export const esTicketCerrado = (estado: EstadoTicket): boolean =>
  estado === 'finalizado' || estado === 'cancelado'

/**
 * Equivalente a `domain.EsTicketSinAsignar`: sin responsable y estado abierto.
 */
export const esTicketSinAsignar = (ticket: Ticket): boolean => {
  if (ticket.responsableId != null && ticket.responsableId.trim() !== '') {
    return false
  }
  return !esTicketCerrado(ticket.estado)
}

const duracionUmbralDias = (dias: number): number => dias * MS_POR_DIA

const antiguedadDesdeCreacion = (ticket: Ticket, ahora: Date): number => {
  const creado = new Date(ticket.fechaCreacion)
  if (Number.isNaN(creado.getTime())) {
    return 0
  }
  return ahora.getTime() - creado.getTime()
}

/** Equivalente a `domain.EsTicketVencidoProxy`. */
export const esTicketVencidoProxy = (ticket: Ticket, ahora: Date): boolean => {
  if (esTicketCerrado(ticket.estado)) {
    return false
  }
  return (
    antiguedadDesdeCreacion(ticket, ahora) >=
    duracionUmbralDias(DIAS_VENCIDO_PROXY_KPI)
  )
}

/** Equivalente a `domain.EsTicketProximoVencerProxy`. */
export const esTicketProximoVencerProxy = (
  ticket: Ticket,
  ahora: Date,
): boolean => {
  if (esTicketCerrado(ticket.estado)) {
    return false
  }
  const d = antiguedadDesdeCreacion(ticket, ahora)
  if (d >= duracionUmbralDias(DIAS_VENCIDO_PROXY_KPI)) {
    return false
  }
  return d >= duracionUmbralDias(DIAS_PROXIMO_VENCER_MINIMO_KPI)
}

export interface ResumenKpiTicketsHome {
  abiertos: number
  sinAsignar: number
  proximoVencerEstimado: number
  vencidosEstimado: number
}

/**
 * Cuenta sobre un listado ya filtrado por API (paridad con `domain.CalcularResumenTicketsHome`).
 */
export const calcularResumenKpiTicketsHome = (
  tickets: readonly Ticket[],
  ahora: Date,
): ResumenKpiTicketsHome => {
  let abiertos = 0
  let sinAsignar = 0
  let proximoVencerEstimado = 0
  let vencidosEstimado = 0
  for (const t of tickets) {
    if (!esTicketCerrado(t.estado)) {
      abiertos += 1
    }
    if (esTicketSinAsignar(t)) {
      sinAsignar += 1
    }
    if (esTicketVencidoProxy(t, ahora)) {
      vencidosEstimado += 1
    } else if (esTicketProximoVencerProxy(t, ahora)) {
      proximoVencerEstimado += 1
    }
  }
  return { abiertos, sinAsignar, proximoVencerEstimado, vencidosEstimado }
}
