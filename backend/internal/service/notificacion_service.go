package service

import (
	"context"

	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/repository"
)

// NotificacionService define la lógica de notificaciones (listar, marcar leídas).
type NotificacionService interface {
	ListarPorUsuario(ctx context.Context, usuarioID string, soloNoLeidas bool) ([]domain.Notificacion, error)
	MarcarComoLeida(ctx context.Context, notificacionID string, usuarioID string) error
	MarcarTodasComoLeidas(ctx context.Context, usuarioID string) error
}

// NotificacionServiceImpl implementa NotificacionService.
type NotificacionServiceImpl struct {
	repos *repository.Repositories
}

// NewNotificacionService crea un NotificacionService con los repositorios inyectados.
func NewNotificacionService(repos *repository.Repositories) NotificacionService {
	return &NotificacionServiceImpl{
		repos: repos,
	}
}

// ListarPorUsuario devuelve las notificaciones del usuario ordenadas por creado_en DESC (5.9).
func (s *NotificacionServiceImpl) ListarPorUsuario(ctx context.Context, usuarioID string, soloNoLeidas bool) ([]domain.Notificacion, error) {
	usuario, err := s.repos.Usuario.ObtenerPorID(ctx, usuarioID)
	if err != nil {
		return nil, err
	}
	if usuario == nil {
		return nil, errores.ErrNoEncontrado
	}
	if !usuario.Activo {
		return nil, errores.ErrEntradaInvalida
	}
	return s.repos.Notificacion.ListarPorUsuario(ctx, usuarioID, soloNoLeidas)
}

// MarcarComoLeida marca una notificación como leída. Valida que pertenezca al usuario (5.9.3).
func (s *NotificacionServiceImpl) MarcarComoLeida(ctx context.Context, notificacionID string, usuarioID string) error {
	notif, err := s.repos.Notificacion.ObtenerPorID(ctx, notificacionID)
	if err != nil {
		return err
	}
	if notif == nil {
		return errores.ErrNoEncontrado
	}
	if notif.UsuarioID != usuarioID {
		return errores.ErrNoAutorizado
	}
	return s.repos.Notificacion.MarcarComoLeida(ctx, notificacionID)
}

// MarcarTodasComoLeidas marca todas las notificaciones del usuario como leídas (5.9.5).
// El repositorio filtra por usuario_id; si usuarioID viene del token, no requiere validación adicional.
func (s *NotificacionServiceImpl) MarcarTodasComoLeidas(ctx context.Context, usuarioID string) error {
	return s.repos.Notificacion.MarcarTodasComoLeidas(ctx, usuarioID)
}
