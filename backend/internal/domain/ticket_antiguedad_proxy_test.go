package domain

import (
	"testing"
	"time"
)

func TestEsTicketVencidoProxy_cerradoNoCuenta(t *testing.T) {
	t.Parallel()
	base := time.Date(2026, 3, 1, 12, 0, 0, 0, time.UTC)
	ticket := &Ticket{Estado: EstadoFinalizado, FechaCreacion: base}
	ahora := base.Add(100 * 24 * time.Hour)
	if EsTicketVencidoProxy(ticket, ahora) {
		t.Fatal("ticket cerrado no debe ser vencido proxy")
	}
	if EsTicketProximoVencerProxy(ticket, ahora) {
		t.Fatal("ticket cerrado no debe ser próximo proxy")
	}
}

func TestEsTicketVencidoYProximoProxy_abierto(t *testing.T) {
	t.Parallel()
	base := time.Date(2026, 3, 1, 12, 0, 0, 0, time.UTC)
	ticket := &Ticket{Estado: EstadoPendiente, FechaCreacion: base}
	cases := []struct {
		name         string
		ahora        time.Time
		esperadoVenc bool
		esperadoProx bool
	}{
		{"dia_4", base.Add(4 * 24 * time.Hour), false, false},
		{"dia_5", base.Add(5 * 24 * time.Hour), false, true},
		{"dia_6", base.Add(6 * 24 * time.Hour), false, true},
		{"dia_7", base.Add(7 * 24 * time.Hour), true, false},
		{"dia_10", base.Add(10 * 24 * time.Hour), true, false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			gotV := EsTicketVencidoProxy(ticket, tc.ahora)
			gotP := EsTicketProximoVencerProxy(ticket, tc.ahora)
			if gotV != tc.esperadoVenc || gotP != tc.esperadoProx {
				t.Fatalf("vencido=%v proximo=%v esperado venc=%v prox=%v",
					gotV, gotP, tc.esperadoVenc, tc.esperadoProx)
			}
		})
	}
}
