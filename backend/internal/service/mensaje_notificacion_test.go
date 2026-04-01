package service

import (
	"testing"

	"sistema-tickets/backend/internal/domain"
)

func TestColeccionarDestinosNuevaRespuesta_creadorNotificaResponsable(t *testing.T) {
	resp := "responsable-uuid"
	ticket := &domain.Ticket{UsuarioCreadorID: "creador-uuid", ResponsableID: &resp}
	d := coleccionarDestinosNuevaRespuesta(ticket, "creador-uuid", true, false, false)
	if len(d) != 1 {
		t.Fatalf("esperado 1 destino, hay %d", len(d))
	}
	if _, ok := d["responsable-uuid"]; !ok {
		t.Fatal("debe notificar al responsable")
	}
}

func TestColeccionarDestinosNuevaRespuesta_responsableNotificaCreador(t *testing.T) {
	resp := "responsable-uuid"
	ticket := &domain.Ticket{UsuarioCreadorID: "creador-uuid", ResponsableID: &resp}
	d := coleccionarDestinosNuevaRespuesta(ticket, "responsable-uuid", false, true, false)
	if len(d) != 1 {
		t.Fatalf("esperado 1 destino, hay %d", len(d))
	}
	if _, ok := d["creador-uuid"]; !ok {
		t.Fatal("debe notificar al creador")
	}
}

func TestColeccionarDestinosNuevaRespuesta_colegaNotificaCreadorYResponsable(t *testing.T) {
	resp := "responsable-uuid"
	ticket := &domain.Ticket{UsuarioCreadorID: "creador-uuid", ResponsableID: &resp}
	d := coleccionarDestinosNuevaRespuesta(ticket, "colega-uuid", false, false, true)
	if len(d) != 2 {
		t.Fatalf("esperado 2 destinos, hay %d", len(d))
	}
	if _, ok := d["creador-uuid"]; !ok {
		t.Fatal("debe notificar al creador")
	}
	if _, ok := d["responsable-uuid"]; !ok {
		t.Fatal("debe notificar al responsable")
	}
}

func TestColeccionarDestinosNuevaRespuesta_colegaNoSeNotificaASiMismo(t *testing.T) {
	resp := "responsable-uuid"
	ticket := &domain.Ticket{UsuarioCreadorID: "colega-uuid", ResponsableID: &resp}
	d := coleccionarDestinosNuevaRespuesta(ticket, "colega-uuid", false, false, true)
	if len(d) != 1 {
		t.Fatalf("esperado 1 destino (solo responsable), hay %d", len(d))
	}
	if _, ok := d["responsable-uuid"]; !ok {
		t.Fatal("debe notificar solo al responsable")
	}
}
