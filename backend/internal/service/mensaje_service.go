package service

import (
	"context"
	"strings"

	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/repository"
)

// MensajeService define la lógica de mensajes (crear, listar por ticket).
type MensajeService interface {
	Crear(ctx context.Context, ticketID string, usuarioID string, contenido string) (*domain.Mensaje, error)
	// ListarPorTicket exige el mismo permiso de lectura que TicketService.ObtenerPorID (incl. cola Imagen).
	ListarPorTicket(ctx context.Context, ticketID string, usuarioID string) ([]domain.Mensaje, error)
}

// MensajeServiceImpl implementa MensajeService.
type MensajeServiceImpl struct {
	repos *repository.Repositories
}

// NewMensajeService crea un MensajeService con los repositorios inyectados.
func NewMensajeService(repos *repository.Repositories) MensajeService {
	return &MensajeServiceImpl{
		repos: repos,
	}
}

// coleccionarDestinosNuevaRespuesta define quién recibe notificación tipo "nueva respuesta" según el autor.
//
// Decisión de negocio (Fase 12):
//   - Si escribe el creador del ticket: notificar al responsable asignado (si hay y no es el autor), para que Imagen vea la entrada del solicitante.
//   - Si escribe el responsable: notificar al creador/solicitante (si no es el autor), para que siga la conversación.
//   - Si escribe un colega Imagen (equipo mismo departamento que el responsable, pero no es creador ni responsable):
//     notificar al creador y al responsable (ninguno debe ser el autor), para que el solicitante vea la respuesta
//     y el responsable asignado se entere de la intervención de un compañero.
//
// Se usa un map para no duplicar usuarioID si las reglas coincidieran en el mismo destinatario.
func coleccionarDestinosNuevaRespuesta(ticket *domain.Ticket, autorID string, esCreador, esResponsable, esColegaImagen bool) map[string]struct{} {
	destinos := make(map[string]struct{})
	if esCreador {
		if ticket.ResponsableID != nil && *ticket.ResponsableID != autorID {
			destinos[*ticket.ResponsableID] = struct{}{}
		}
		return destinos
	}
	if esResponsable {
		if ticket.UsuarioCreadorID != autorID {
			destinos[ticket.UsuarioCreadorID] = struct{}{}
		}
		return destinos
	}
	if esColegaImagen {
		if ticket.UsuarioCreadorID != autorID {
			destinos[ticket.UsuarioCreadorID] = struct{}{}
		}
		if ticket.ResponsableID != nil && *ticket.ResponsableID != autorID {
			destinos[*ticket.ResponsableID] = struct{}{}
		}
	}
	return destinos
}

// Crear inserta un mensaje en un ticket (5.8). Pueden escribir: creador, responsable o miembro del
// equipo Imagen (mismo departamento Imagen que el responsable asignado, Fase 12).
// No permite mensajes si el ticket está finalizado o cancelado (Fase 10).
// Las notificaciones "nueva respuesta" siguen coleccionarDestinosNuevaRespuesta.
func (s *MensajeServiceImpl) Crear(ctx context.Context, ticketID string, usuarioID string, contenido string) (*domain.Mensaje, error) {
	contenido = strings.TrimSpace(contenido)
	if contenido == "" {
		return nil, errores.ErrEntradaInvalida
	}
	var mensajeCreado *domain.Mensaje
	err := s.repos.RunInTransaction(ctx, func(reposTx *repository.Repositories) error {
		ticket, err := reposTx.Ticket.ObtenerPorID(ctx, ticketID)
		if err != nil {
			return err
		}
		if ticket == nil {
			return errores.ErrNoEncontrado
		}
		usuario, err := reposTx.Usuario.ObtenerPorID(ctx, usuarioID)
		if err != nil {
			return err
		}
		if usuario == nil || !usuario.Activo {
			return errores.ErrNoEncontrado
		}
		esCreador, esResponsable, esColegaImagen, autorizado, err := permisoParticipacionTicket(ctx, reposTx, ticket, usuario, false)
		if err != nil {
			return err
		}
		if !autorizado {
			return errores.ErrNoAutorizado
		}
		if domain.EsTicketCerrado(ticket.Estado) {
			return errores.ErrorTicketCerradoMensajes()
		}
		mensaje := &domain.Mensaje{
			TicketID:  ticketID,
			UsuarioID: usuarioID,
			Contenido: contenido,
		}
		if err := reposTx.Mensaje.Crear(ctx, mensaje); err != nil {
			return err
		}
		mensajeCreado = mensaje
		destinosNotif := coleccionarDestinosNuevaRespuesta(ticket, usuarioID, esCreador, esResponsable, esColegaImagen)
		for uid := range destinosNotif {
			notif := &domain.Notificacion{
				UsuarioID: uid,
				TicketID:  ticketID,
				Tipo:      domain.TipoNotificacionNuevaRespuesta,
				Leida:     false,
			}
			if err := reposTx.Notificacion.Crear(ctx, notif); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return mensajeCreado, nil
}

// ListarPorTicket devuelve los mensajes del ticket si el usuario puede ver el ticket (creador, responsable, admin, cola Imagen).
func (s *MensajeServiceImpl) ListarPorTicket(ctx context.Context, ticketID string, usuarioID string) ([]domain.Mensaje, error) {
	ticket, err := s.repos.Ticket.ObtenerPorID(ctx, ticketID)
	if err != nil {
		return nil, err
	}
	if ticket == nil {
		return nil, errores.ErrNoEncontrado
	}
	usuario, err := s.repos.Usuario.ObtenerPorID(ctx, usuarioID)
	if err != nil {
		return nil, err
	}
	if usuario == nil || !usuario.Activo {
		return nil, errores.ErrNoEncontrado
	}
	_, _, _, autorizado, err := permisoParticipacionTicket(ctx, s.repos, ticket, usuario, true)
	if err != nil {
		return nil, err
	}
	if !autorizado {
		return nil, errores.ErrNoAutorizado
	}
	return s.repos.Mensaje.ListarPorTicket(ctx, ticketID)
}
