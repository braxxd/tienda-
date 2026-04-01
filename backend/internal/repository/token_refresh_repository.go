package repository

import (
	"context"

	"sistema-tickets/backend/internal/domain"
)

// TokenRefreshRepository define el acceso a datos de refresh tokens.
type TokenRefreshRepository interface {
	Crear(ctx context.Context, t *domain.TokenRefresh) error
	ObtenerPorTokenHash(ctx context.Context, tokenHash string) (*domain.TokenRefresh, error)
	RevocarPorID(ctx context.Context, id string) error
	RevocarTodosDelUsuario(ctx context.Context, usuarioID string) error
	// EliminarExpirados borra tokens ya vencidos y devuelve la cantidad eliminada (limpieza).
	EliminarExpirados(ctx context.Context) (int64, error)
}
