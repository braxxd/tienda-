package repository

import (
	"context"

	"sistema-tickets/backend/internal/domain"
)

// HistorialEstadoRepository define el acceso a datos del historial de estados del ticket.
type HistorialEstadoRepository interface {
	Registrar(ctx context.Context, h *domain.HistorialEstado) error
	ListarPorTicket(ctx context.Context, ticketID string) ([]domain.HistorialEstado, error)
}
