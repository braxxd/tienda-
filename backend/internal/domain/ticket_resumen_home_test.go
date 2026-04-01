package domain

import (
	"testing"
	"time"
)

func TestCalcularResumenTicketsHome_abiertosYProxies(t *testing.T) {
	t.Parallel()
	base := time.Date(2026, 3, 1, 12, 0, 0, 0, time.UTC)
	r := "resp"
	tickets := []Ticket{
		{Estado: EstadoPendiente, FechaCreacion: base},
		{Estado: EstadoFinalizado, FechaCreacion: base},
		{Estado: EstadoPendiente, ResponsableID: &r, FechaCreacion: base.Add(6 * 24 * time.Hour)},
	}
	ahora := base.Add(10 * 24 * time.Hour)
	got := CalcularResumenTicketsHome(tickets, ahora)
	if got.Abiertos != 2 {
		t.Fatalf("abiertos=%d, esperado 2", got.Abiertos)
	}
	if got.SinAsignar != 1 {
		t.Fatalf("sinAsignar=%d, esperado 1", got.SinAsignar)
	}
	if got.VencidosEstimado != 1 {
		t.Fatalf("vencidos=%d, esperado 1 (solo el pendiente sin responsable con antigüedad >= 7d)", got.VencidosEstimado)
	}
	if got.ProximoVencerEstimado != 0 {
		t.Fatalf("proximo=%d, esperado 0", got.ProximoVencerEstimado)
	}
}
