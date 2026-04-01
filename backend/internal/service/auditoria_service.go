package service

import (
	"context"
	"strings"

	"sistema-tickets/backend/internal/authctx"
	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/repository"
)

// AuditoriaInput agrupa los datos para registrar un evento de auditoría (5.10).
type AuditoriaInput struct {
	TipoAccion string
	UsuarioID  *string
	Entidad    *string
	EntidadID  *string
	Detalles   []byte
}

// AuditoriaService define la lógica de auditoría (registrar eventos desde handlers).
type AuditoriaService interface {
	Registrar(ctx context.Context, input AuditoriaInput) error
	// Listar devuelve una página del log de auditoría (paginación y filtros en repository.AuditoriaFiltros).
	// Solo administradores (5.10.6). Autorización alineada con handler.verificarAdmin (RolDesdeContext primero).
	Listar(ctx context.Context, usuarioID string, filtros *repository.AuditoriaFiltros) ([]domain.Auditoria, error)
	// Contar devuelve el total de registros que cumplen el filtro (mismos criterios que Listar, sin límite). Solo administradores.
	Contar(ctx context.Context, usuarioID string, filtros *repository.AuditoriaFiltros) (int64, error)
}

// AuditoriaServiceImpl implementa AuditoriaService.
type AuditoriaServiceImpl struct {
	repos *repository.Repositories
}

// NewAuditoriaService crea un AuditoriaService con los repositorios inyectados.
func NewAuditoriaService(repos *repository.Repositories) AuditoriaService {
	return &AuditoriaServiceImpl{
		repos: repos,
	}
}

// Registrar inserta un registro de auditoría (5.10.2). No requiere transacción.
func (s *AuditoriaServiceImpl) Registrar(ctx context.Context, input AuditoriaInput) error {
	if strings.TrimSpace(input.TipoAccion) == "" {
		return errores.ErrEntradaInvalida
	}
	auditoria := &domain.Auditoria{
		TipoAccion: strings.TrimSpace(input.TipoAccion),
		UsuarioID:  input.UsuarioID,
		Entidad:    input.Entidad,
		EntidadID:  input.EntidadID,
		Detalles:   input.Detalles,
	}
	return s.repos.Auditoria.Registrar(ctx, auditoria)
}

// asegurarAdministradorAuditoria replica la lógica de handler.verificarAdmin: RolDesdeContext evita
// ObtenerPorID cuando el JWT ya trae el rol; si no hay rol en contexto, consulta BD como verificarAdmin.
func (s *AuditoriaServiceImpl) asegurarAdministradorAuditoria(ctx context.Context, usuarioID string) error {
	idCtx, ok := authctx.UsuarioIDDesdeContext(ctx)
	if !ok || idCtx != usuarioID {
		return errores.ErrCredencialesInvalidas
	}
	rol, okRol := authctx.RolDesdeContext(ctx)
	if okRol {
		if rol == string(domain.RolAdministrador) {
			return nil
		}
		return errores.ErrNoAutorizado
	}
	u, err := s.repos.Usuario.ObtenerPorID(ctx, usuarioID)
	if err != nil {
		return err
	}
	if u == nil {
		return errores.ErrNoEncontrado
	}
	if u.Rol != domain.RolAdministrador {
		return errores.ErrNoAutorizado
	}
	return nil
}

// Listar devuelve el log de auditoría con filtros y paginación (5.10.6). Reenvía filtros al repositorio sin transformarlos.
func (s *AuditoriaServiceImpl) Listar(ctx context.Context, usuarioID string, filtros *repository.AuditoriaFiltros) ([]domain.Auditoria, error) {
	if err := s.asegurarAdministradorAuditoria(ctx, usuarioID); err != nil {
		return nil, err
	}
	return s.repos.Auditoria.Listar(ctx, filtros)
}

// Contar devuelve el total para el mismo conjunto de filtros que Listar (sin límite/offset en SQL).
func (s *AuditoriaServiceImpl) Contar(ctx context.Context, usuarioID string, filtros *repository.AuditoriaFiltros) (int64, error) {
	if err := s.asegurarAdministradorAuditoria(ctx, usuarioID); err != nil {
		return 0, err
	}
	return s.repos.Auditoria.Contar(ctx, filtros)
}
