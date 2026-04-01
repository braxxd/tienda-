package repository

import (
	"context"
	"time"

	"sistema-tickets/backend/internal/domain"
)

// TicketFiltros agrupa criterios opcionales para ListarTodos (admin). Campos nil = no filtrar.
type TicketFiltros struct {
	Estado                    *domain.EstadoTicket
	TipoSolicitud             *domain.TipoSolicitud
	DepartamentoSolicitanteID *string
	UsuarioCreadorID          *string
	ResponsableID             *string
}

// TicketRepository define el acceso a datos de tickets.
type TicketRepository interface {
	Crear(ctx context.Context, t *domain.Ticket) error
	ObtenerPorID(ctx context.Context, id string) (*domain.Ticket, error)
	ListarPorCreador(ctx context.Context, usuarioID string) ([]domain.Ticket, error)
	ListarPorResponsable(ctx context.Context, responsableID string) ([]domain.Ticket, error)
	// ListarPorDepartamentoImagen: tickets JOIN usuario responsable WHERE responsable.departamento_id = departamentoImagenId (y responsable_id NOT NULL). es_imagen valida el servicio.
	ListarPorDepartamentoImagen(ctx context.Context, departamentoImagenID string) ([]domain.Ticket, error)
	ListarTodos(ctx context.Context, filtros *TicketFiltros) ([]domain.Ticket, error)
	ActualizarEstado(ctx context.Context, id string, estado domain.EstadoTicket, fechaCierre *time.Time) error
	AsignarResponsable(ctx context.Context, ticketID, responsableID string) error
	// ContarAltasPorDiaPorCreador: buckets UTC por día; rango [desdeUTC, hastaExclUTC).
	ContarAltasPorDiaPorCreador(ctx context.Context, usuarioCreadorID string, desdeUTC, hastaExclUTC time.Time) ([]DiaCantidad, error)
	// ContarAltasPorDiaDepartamentoImagen: misma semántica que ListarPorDepartamentoImagen.
	ContarAltasPorDiaDepartamentoImagen(ctx context.Context, departamentoImagenID string, desdeUTC, hastaExclUTC time.Time) ([]DiaCantidad, error)
	// ContarAltasPorDiaTodos: todos los tickets (admin).
	ContarAltasPorDiaTodos(ctx context.Context, desdeUTC, hastaExclUTC time.Time) ([]DiaCantidad, error)
}

// DiaCantidad es un par fecha (solo día UTC) + total para agregaciones diarias.
type DiaCantidad struct {
	Dia      time.Time
	Cantidad int
}
