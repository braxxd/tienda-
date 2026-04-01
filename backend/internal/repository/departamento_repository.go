package repository

import (
	"context"

	"sistema-tickets/backend/internal/domain"
)

// DepartamentoRepository define el acceso a datos de departamentos.
type DepartamentoRepository interface {
	Listar(ctx context.Context) ([]domain.Departamento, error)
	ObtenerPorID(ctx context.Context, id string) (*domain.Departamento, error)
	ObtenerDepartamentoImagen(ctx context.Context) (*domain.Departamento, error)
}
