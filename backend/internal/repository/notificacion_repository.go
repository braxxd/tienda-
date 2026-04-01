package repository

import (
	"context"

	"sistema-tickets/backend/internal/domain"
)

// NotificacionRepository define el acceso a datos de notificaciones.
type NotificacionRepository interface {
	Crear(ctx context.Context, n *domain.Notificacion) error
	ObtenerPorID(ctx context.Context, id string) (*domain.Notificacion, error)
	ListarPorUsuario(ctx context.Context, usuarioID string, soloNoLeidas bool) ([]domain.Notificacion, error)
	MarcarComoLeida(ctx context.Context, id string) error
	MarcarTodasComoLeidas(ctx context.Context, usuarioID string) error
}
