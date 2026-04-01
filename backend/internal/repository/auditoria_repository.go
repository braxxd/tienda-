package repository

import (
	"context"
	"time"

	"sistema-tickets/backend/internal/domain"
)

// Límites de paginación para Listar auditoría (misma semántica en servicio/handlers).
const (
	AuditoriaLimiteMaximo         = 100
	AuditoriaLimitePredeterminado = 50
)

// AuditoriaFiltros agrupa criterios opcionales para Listar y Contar. Campos nil = no filtrar.
// TipoAccion es un solo valor (igualdad exacta con tipo_accion en BD). Para varios tipos, llamar Listar varias veces o ampliar el repositorio con IN (...).
// Limite y Desplazamiento solo aplican a Listar; Contar ignora esos campos y usa el resto del filtro.
type AuditoriaFiltros struct {
	UsuarioID      *string
	TipoAccion     *string
	Entidad        *string
	EntidadID      *string
	FechaDesde     *time.Time
	FechaHasta     *time.Time
	Limite         *int
	Desplazamiento *int
}

// AuditoriaRepository define el acceso a datos de auditoría.
type AuditoriaRepository interface {
	Registrar(ctx context.Context, a *domain.Auditoria) error
	Listar(ctx context.Context, filtros *AuditoriaFiltros) ([]domain.Auditoria, error)
	// Contar devuelve el número de filas que cumplen el filtro (sin paginación). Mismos WHERE que Listar.
	Contar(ctx context.Context, filtros *AuditoriaFiltros) (int64, error)
}
