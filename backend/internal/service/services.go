// Package service contiene la lógica de negocio.
//
// Este archivo agrupa la inyección de todos los servicios (5.11.1, 5.11.2).

package service

import (
	"sistema-tickets/backend/internal/config"
	"sistema-tickets/backend/internal/repository"
)

// Services agrupa todos los servicios inyectados para los handlers (5.11.1).
type Services struct {
	Auth         AuthService
	Usuario      UsuarioService
	Ticket       TicketService
	Mensaje      MensajeService
	Notificacion NotificacionService
	Auditoria    AuditoriaService
	Departamento DepartamentoService
	Adjunto      AdjuntoService
}

// validadorContraseñaParaRuntime elige bcrypt salvo AUTH_DEV_PLACEHOLDER=true (solo desarrollo).
func validadorContraseñaParaRuntime(cfg config.Config) ContraseñaValidator {
	if cfg.AuthDevPlaceholder {
		return ContraseñaPlaceholder{}
	}
	return ContraseñaBcrypt{}
}

// NewServices instancia todos los servicios con repositorios y config inyectados (5.11.2).
func NewServices(repos *repository.Repositories, cfg config.Config) *Services {
	authCfg := AuthConfigFromConfig(cfg)
	validador := validadorContraseñaParaRuntime(cfg)
	return &Services{
		Auth:         NewAuthService(repos.Usuario, repos.TokenRefresh, authCfg, validador),
		Usuario:      NewUsuarioService(repos.Usuario, repos.Departamento, cfg.BcryptCost),
		Ticket:       NewTicketService(repos),
		Mensaje:      NewMensajeService(repos),
		Notificacion: NewNotificacionService(repos),
		Auditoria:    NewAuditoriaService(repos),
		Departamento: NewDepartamentoService(repos.Departamento),
		Adjunto:      NewAdjuntoService(repos, cfg.UploadDir),
	}
}
