package repository

import (
	"context"

	"sistema-tickets/backend/internal/domain"
)

// HistorialReasignacionRepository define el acceso a datos del historial de reasignaciones.
type HistorialReasignacionRepository interface {
	Registrar(ctx context.Context, h *domain.HistorialReasignacion) error
	ListarPorTicket(ctx context.Context, ticketID string) ([]domain.HistorialReasignacion, error)
}
