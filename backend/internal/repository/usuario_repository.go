package repository

import (
	"context"

	"sistema-tickets/backend/internal/domain"
)

// UsuarioRepository define el acceso a datos de usuarios.
type UsuarioRepository interface {
	Crear(ctx context.Context, u *domain.Usuario) error
	ObtenerPorID(ctx context.Context, id string) (*domain.Usuario, error)
	ObtenerPorEmail(ctx context.Context, email string) (*domain.Usuario, error)
	Listar(ctx context.Context) ([]domain.Usuario, error)
	ListarPorDepartamento(ctx context.Context, departamentoID string) ([]domain.Usuario, error)
	ListarActivosPorRol(ctx context.Context, rol domain.RolUsuario) ([]domain.Usuario, error)
	ListarActivosPorRolEnDepartamento(ctx context.Context, rol domain.RolUsuario, departamentoID string) ([]domain.Usuario, error)
	Actualizar(ctx context.Context, u *domain.Usuario) error
}
