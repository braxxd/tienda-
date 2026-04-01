package service

import (
	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/repository"
)

// TicketFiltrosQuery representa los filtros de lista como query params (para handlers).
// Campos vacíos se ignoran al construir repository.TicketFiltros.
type TicketFiltrosQuery struct {
	Estado                    string
	TipoSolicitud             string
	DepartamentoSolicitanteID string
	UsuarioCreadorID          string
	ResponsableID             string
}

// TicketFiltrosDesdeQuery convierte TicketFiltrosQuery a repository.TicketFiltros.
// Campos vacíos se omiten. Para uso en handlers al parsear GET /tickets?estado=...&...
func TicketFiltrosDesdeQuery(q TicketFiltrosQuery) *repository.TicketFiltros {
	f := &repository.TicketFiltros{}
	if q.Estado != "" {
		e := domain.EstadoTicket(q.Estado)
		f.Estado = &e
	}
	if q.TipoSolicitud != "" {
		t := domain.TipoSolicitud(q.TipoSolicitud)
		f.TipoSolicitud = &t
	}
	if q.DepartamentoSolicitanteID != "" {
		f.DepartamentoSolicitanteID = &q.DepartamentoSolicitanteID
	}
	if q.UsuarioCreadorID != "" {
		f.UsuarioCreadorID = &q.UsuarioCreadorID
	}
	if q.ResponsableID != "" {
		f.ResponsableID = &q.ResponsableID
	}
	return f
}
