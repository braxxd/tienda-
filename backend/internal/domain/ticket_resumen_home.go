package domain

import "time"

// TicketResumenHome agrega conteos para la fila «lo más importante» (Fase 3 / métricas Fase 0).
// Misma base que el listado visible para el usuario; JSON camelCase para el cliente.
type TicketResumenHome struct {
	Abiertos                int `json:"abiertos"`
	SinAsignar              int `json:"sinAsignar"`
	ProximoVencerEstimado   int `json:"proximoVencerEstimado"`
	VencidosEstimado        int `json:"vencidosEstimado"`
}

// CalcularResumenTicketsHome aplica las reglas de dominio sobre un slice ya filtrado por visibilidad.
func CalcularResumenTicketsHome(tickets []Ticket, ahora time.Time) TicketResumenHome {
	var r TicketResumenHome
	for i := range tickets {
		t := &tickets[i]
		if !EsTicketCerrado(t.Estado) {
			r.Abiertos++
		}
		if EsTicketSinAsignar(t) {
			r.SinAsignar++
		}
		if EsTicketVencidoProxy(t, ahora) {
			r.VencidosEstimado++
		} else if EsTicketProximoVencerProxy(t, ahora) {
			r.ProximoVencerEstimado++
		}
	}
	return r
}
