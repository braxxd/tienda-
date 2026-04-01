package repository

import (
	"context"

	"sistema-tickets/backend/internal/domain"
)

// MensajeRepository define el acceso a datos de mensajes.
type MensajeRepository interface {
	Crear(ctx context.Context, m *domain.Mensaje) error
	ListarPorTicket(ctx context.Context, ticketID string) ([]domain.Mensaje, error)
}
