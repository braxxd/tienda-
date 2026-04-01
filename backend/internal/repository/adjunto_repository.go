package repository

import (
	"context"

	"sistema-tickets/backend/internal/domain"
)

// AdjuntoRepository define el acceso a datos de adjuntos.
type AdjuntoRepository interface {
	Crear(ctx context.Context, a *domain.Adjunto) error
	ListarPorTicket(ctx context.Context, ticketID string) ([]domain.Adjunto, error)
	ObtenerPorID(ctx context.Context, id string) (*domain.Adjunto, error)
}
