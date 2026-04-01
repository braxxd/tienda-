package domain

import "time"

// Umbrales proxy para «próximo a vencer» y «vencido» sin campo SLA en BD.
// Son días en sentido de duración (24h × N) desde FechaCreacion; no son días calendario ni SLA contractual.
// Ver docs/metricas-ticket-fase0.md (Paso A2).
const (
	DiasProximoVencerMinimo = 5
	DiasVencidoProxy        = 7
)

// EsTicketVencidoProxy: ticket abierto cuya antigüedad desde fecha_creacion >= diasVencidoProxy (7) × 24h.
// No implica incumplimiento contractual; sustituir cuando exista SLA o fecha_vencimiento en dominio.
func EsTicketVencidoProxy(t *Ticket, ahora time.Time) bool {
	if t == nil || EsTicketCerrado(t.Estado) {
		return false
	}
	return antiguedadDesdeCreacion(t, ahora) >= duracionUmbralDias(DiasVencidoProxy)
}

// EsTicketProximoVencerProxy: ticket abierto en ventana [diasProximoVencerMinimo, diasVencidoProxy) desde creación (p. ej. 5–7 días en duración 24h).
// Excluye los ya «vencido proxy» y los cerrados.
func EsTicketProximoVencerProxy(t *Ticket, ahora time.Time) bool {
	if t == nil || EsTicketCerrado(t.Estado) {
		return false
	}
	d := antiguedadDesdeCreacion(t, ahora)
	if d >= duracionUmbralDias(DiasVencidoProxy) {
		return false
	}
	return d >= duracionUmbralDias(DiasProximoVencerMinimo)
}

func antiguedadDesdeCreacion(t *Ticket, ahora time.Time) time.Duration {
	if t == nil {
		return 0
	}
	return ahora.Sub(t.FechaCreacion)
}

func duracionUmbralDias(n int) time.Duration {
	return time.Duration(n) * 24 * time.Hour
}
