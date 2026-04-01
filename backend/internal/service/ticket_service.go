package service

import (
	"context"
	"time"

	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/repository"
)

// TicketService define la lógica de tickets (crear con Round Robin, listar, obtener, cambiar estado, reasignar).
type TicketService interface {
	Crear(ctx context.Context, ticket *domain.Ticket) error
	Listar(ctx context.Context, usuarioID string, filtros *repository.TicketFiltros) ([]domain.Ticket, error)
	// ResumenHome agrega métricas sobre el mismo alcance que Listar sin filtros (Fase 3).
	ResumenHome(ctx context.Context, usuarioID string) (domain.TicketResumenHome, error)
	// AltasPorDiaHome serie de altas diarias (Fase 6); granularidad vacía o "dia"; fechas opcionales → últimos 7 días UTC.
	AltasPorDiaHome(ctx context.Context, usuarioID string, desdeStr, hastaStr *string, granularidad string) (domain.TicketAltasPorDiaResponse, error)
	ObtenerPorID(ctx context.Context, ticketID string, usuarioID string) (*domain.Ticket, error)
	// CambiarEstado devuelve estadoAnterior solo si err == nil (misma transacción que el cambio; sin carrera con un prefetch en handler).
	CambiarEstado(ctx context.Context, ticketID string, estadoNuevo domain.EstadoTicket, usuarioID string) (estadoAnterior domain.EstadoTicket, err error)
	// Reasignar devuelve responsableAnteriorID solo si err == nil (copia del valor en BD antes del cambio, misma transacción; nil si no había responsable).
	Reasignar(ctx context.Context, ticketID string, nuevoResponsableID string, usuarioID string) (responsableAnteriorID *string, err error)
}

// TicketServiceImpl implementa TicketService.
type TicketServiceImpl struct {
	repos *repository.Repositories
}

// NewTicketService crea un TicketService con los repositorios inyectados.
// Usa Repositories para RunInTransaction y acceso a Ticket, Departamento, Usuario,
// HistorialReasignacion y Notificacion.
func NewTicketService(repos *repository.Repositories) TicketService {
	return &TicketServiceImpl{
		repos: repos,
	}
}

// Crear inserta un ticket con asignación Round Robin (5.4.3: sin asignación; 5.4.4-5.4.7: Round Robin, historial, notificación).
// Si el creador no es administrador, departamento_solicitante debe ser el mismo que el departamento del creador (Fase 12).
func (s *TicketServiceImpl) Crear(ctx context.Context, ticket *domain.Ticket) error {
	return s.repos.RunInTransaction(ctx, func(reposTx *repository.Repositories) error {
		creador, err := reposTx.Usuario.ObtenerPorID(ctx, ticket.UsuarioCreadorID)
		if err != nil {
			return err
		}
		if creador == nil {
			return errores.ErrNoEncontrado
		}
		if !creador.Activo {
			return errores.ErrEntradaInvalida
		}
		if creador.Rol != domain.RolAdministrador && ticket.DepartamentoSolicitanteID != creador.DepartamentoID {
			return errores.ErrorDepartamentoSolicitanteDistintoCreador()
		}
		deptSolicitante, err := reposTx.Departamento.ObtenerPorID(ctx, ticket.DepartamentoSolicitanteID)
		if err != nil {
			return err
		}
		if deptSolicitante == nil {
			return errores.ErrViolacionFK
		}
		ticket.Estado = domain.EstadoPendiente
		ticket.ResponsableID = nil
		if err := reposTx.Ticket.Crear(ctx, ticket); err != nil {
			return err
		}
		deptImagen, err := reposTx.Departamento.ObtenerDepartamentoImagen(ctx)
		if err != nil {
			return err
		}
		if deptImagen == nil {
			return nil
		}
		usuariosImagen, err := reposTx.Usuario.ListarActivosPorRolEnDepartamento(ctx, domain.RolImagen, deptImagen.ID)
		if err != nil {
			return err
		}
		if len(usuariosImagen) == 0 {
			return nil
		}
		responsableID, err := seleccionarResponsableRoundRobin(ctx, usuariosImagen, reposTx.Ticket)
		if err != nil {
			return err
		}
		if err := reposTx.Ticket.AsignarResponsable(ctx, ticket.ID, responsableID); err != nil {
			return err
		}
		ticket.ResponsableID = &responsableID
		historial := &domain.HistorialReasignacion{
			TicketID:              ticket.ID,
			ResponsableAnteriorID: nil,
			ResponsableNuevoID:    responsableID,
			UsuarioReasignoID:     ticket.UsuarioCreadorID,
		}
		if err := reposTx.HistorialReasignacion.Registrar(ctx, historial); err != nil {
			return err
		}
		notificacion := &domain.Notificacion{
			UsuarioID: responsableID,
			TicketID:  ticket.ID,
			Tipo:      domain.TipoNotificacionAsignado,
			Leida:     false,
		}
		if err := reposTx.Notificacion.Crear(ctx, notificacion); err != nil {
			return err
		}
		return nil
	})
}

// Listar devuelve los tickets según el rol del usuario autenticado (5.5).
// Solicitante: tickets creados por él. Imagen: cola del departamento Imagen vía ListarPorDepartamentoImagen
// con el id canónico obtenido de ObtenerDepartamentoImagen (debe coincidir con usuario.departamento_id), Fase 12.
// Admin: todos (filtros opcionales).
// Orden: fecha_creacion DESC. Formato: []domain.Ticket (solo ticket, sin datos relacionados).
func (s *TicketServiceImpl) Listar(ctx context.Context, usuarioID string, filtros *repository.TicketFiltros) ([]domain.Ticket, error) {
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
	if usuario.Rol == domain.RolSolicitante {
		return s.repos.Ticket.ListarPorCreador(ctx, usuarioID)
	}
	if usuario.Rol == domain.RolImagen {
		deptImagen, err := s.repos.Departamento.ObtenerDepartamentoImagen(ctx)
		if err != nil {
			return nil, err
		}
		if deptImagen == nil {
			return []domain.Ticket{}, nil
		}
		if usuario.DepartamentoID != deptImagen.ID {
			return nil, errores.ErrNoAutorizado
		}
		return s.repos.Ticket.ListarPorDepartamentoImagen(ctx, deptImagen.ID)
	}
	if usuario.Rol == domain.RolAdministrador {
		return s.repos.Ticket.ListarTodos(ctx, filtros)
	}
	return nil, nil
}

// ResumenHome devuelve conteos alineados a Fase 0 / domain sobre los mismos tickets que Listar sin filtros (mismo alcance por rol).
func (s *TicketServiceImpl) ResumenHome(ctx context.Context, usuarioID string) (domain.TicketResumenHome, error) {
	lista, err := s.Listar(ctx, usuarioID, nil)
	if err != nil {
		return domain.TicketResumenHome{}, err
	}
	return domain.CalcularResumenTicketsHome(lista, time.Now()), nil
}

// ObtenerPorID devuelve un ticket por ID si el usuario tiene permiso: creador, responsable, administrador
// o miembro rol imagen cuyo ticket está en la cola del departamento Imagen (misma regla que Listar; Fase 12).
func (s *TicketServiceImpl) ObtenerPorID(ctx context.Context, ticketID string, usuarioID string) (*domain.Ticket, error) {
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
	return ticket, nil
}

// transicionesPermitidas define las transiciones de estado válidas (5.6.3).
var transicionesPermitidas = map[domain.EstadoTicket][]domain.EstadoTicket{
	domain.EstadoPendiente:  {domain.EstadoEnProceso, domain.EstadoFinalizado, domain.EstadoCancelado},
	domain.EstadoEnProceso:  {domain.EstadoFinalizado, domain.EstadoCancelado},
	domain.EstadoFinalizado: {},
	domain.EstadoCancelado:  {},
}

func esTransicionValida(actual, nuevo domain.EstadoTicket) bool {
	if actual == nuevo {
		return false
	}
	for _, p := range transicionesPermitidas[actual] {
		if p == nuevo {
			return true
		}
	}
	return false
}

// CambiarEstado actualiza el estado del ticket (5.6). usuarioID: quien realiza el cambio (historial y permisos).
//
// Pueden cambiar estado: creador (solicitante), responsable asignado, administrador o colega Imagen del mismo
// departamento que el responsable (mismas transiciones: p. ej. finalizar/cancelar; alineado al levantamiento §4.3).
//
// Si err == nil, estadoAnterior es el estado persistido antes del cambio (lectura en la misma transacción).
func (s *TicketServiceImpl) CambiarEstado(ctx context.Context, ticketID string, estadoNuevo domain.EstadoTicket, usuarioID string) (estadoAnterior domain.EstadoTicket, err error) {
	anteriorPersistido := domain.EstadoTicket("")
	err = s.repos.RunInTransaction(ctx, func(reposTx *repository.Repositories) error {
		ticket, err := reposTx.Ticket.ObtenerPorID(ctx, ticketID)
		if err != nil {
			return err
		}
		if ticket == nil {
			return errores.ErrNoEncontrado
		}
		anteriorPersistido = ticket.Estado
		if !esTransicionValida(ticket.Estado, estadoNuevo) {
			return errores.ErrEntradaInvalida
		}
		usuario, err := reposTx.Usuario.ObtenerPorID(ctx, usuarioID)
		if err != nil {
			return err
		}
		if usuario == nil {
			return errores.ErrNoEncontrado
		}
		if !usuario.Activo {
			return errores.ErrEntradaInvalida
		}
		_, _, _, autorizado, err := permisoParticipacionTicket(ctx, reposTx, ticket, usuario, true)
		if err != nil {
			return err
		}
		if !autorizado {
			return errores.ErrNoAutorizado
		}
		var fechaCierre *time.Time
		if estadoNuevo == domain.EstadoFinalizado || estadoNuevo == domain.EstadoCancelado {
			ahora := time.Now()
			fechaCierre = &ahora
		}
		if err := reposTx.Ticket.ActualizarEstado(ctx, ticketID, estadoNuevo, fechaCierre); err != nil {
			return err
		}
		estadoAnteriorPtr := &ticket.Estado
		historial := &domain.HistorialEstado{
			TicketID:       ticketID,
			EstadoAnterior: estadoAnteriorPtr,
			EstadoNuevo:    estadoNuevo,
			UsuarioID:      usuarioID,
		}
		if err := reposTx.HistorialEstado.Registrar(ctx, historial); err != nil {
			return err
		}
		if estadoNuevo == domain.EstadoFinalizado || estadoNuevo == domain.EstadoCancelado {
			tipoNotif := domain.TipoNotificacionFinalizado
			if estadoNuevo == domain.EstadoCancelado {
				tipoNotif = domain.TipoNotificacionCancelado
			}
			notifCreador := &domain.Notificacion{
				UsuarioID: ticket.UsuarioCreadorID,
				TicketID:  ticketID,
				Tipo:      tipoNotif,
				Leida:     false,
			}
			if err := reposTx.Notificacion.Crear(ctx, notifCreador); err != nil {
				return err
			}
			if ticket.ResponsableID != nil && *ticket.ResponsableID != ticket.UsuarioCreadorID {
				notifResp := &domain.Notificacion{
					UsuarioID: *ticket.ResponsableID,
					TicketID:  ticketID,
					Tipo:      tipoNotif,
					Leida:     false,
				}
				if err := reposTx.Notificacion.Crear(ctx, notifResp); err != nil {
					return err
				}
			}
		}
		estadoAnterior = anteriorPersistido
		return nil
	})
	return estadoAnterior, err
}

// Reasignar cambia el responsable del ticket (5.7). Solo administrador (Fase 9).
//
// Si err == nil, responsableAnteriorID es una copia del UUID anterior o nil (sin asignación previa).
func (s *TicketServiceImpl) Reasignar(ctx context.Context, ticketID string, nuevoResponsableID string, usuarioID string) (responsableAnteriorID *string, err error) {
	var copiaResponsableAnterior *string
	err = s.repos.RunInTransaction(ctx, func(reposTx *repository.Repositories) error {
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
		if usuario == nil {
			return errores.ErrNoEncontrado
		}
		if !usuario.Activo {
			return errores.ErrEntradaInvalida
		}
		if usuario.Rol != domain.RolAdministrador {
			return errores.ErrNoAutorizado
		}
		nuevoResp, err := reposTx.Usuario.ObtenerPorID(ctx, nuevoResponsableID)
		if err != nil {
			return err
		}
		if nuevoResp == nil {
			return errores.ErrNoEncontrado
		}
		if !nuevoResp.Activo {
			return errores.ErrEntradaInvalida
		}
		if nuevoResp.Rol != domain.RolImagen {
			return errores.ErrEntradaInvalida
		}
		deptImagen, err := reposTx.Departamento.ObtenerDepartamentoImagen(ctx)
		if err != nil {
			return err
		}
		if deptImagen == nil || nuevoResp.DepartamentoID != deptImagen.ID {
			return errores.ErrEntradaInvalida
		}
		if ticket.ResponsableID != nil && *ticket.ResponsableID == nuevoResponsableID {
			return errores.ErrEntradaInvalida
		}
		if ticket.ResponsableID != nil {
			x := *ticket.ResponsableID
			copiaResponsableAnterior = &x
		}
		if err := reposTx.Ticket.AsignarResponsable(ctx, ticketID, nuevoResponsableID); err != nil {
			return err
		}
		historial := &domain.HistorialReasignacion{
			TicketID:              ticketID,
			ResponsableAnteriorID: ticket.ResponsableID,
			ResponsableNuevoID:    nuevoResponsableID,
			UsuarioReasignoID:     usuarioID,
		}
		if err := reposTx.HistorialReasignacion.Registrar(ctx, historial); err != nil {
			return err
		}
		notificacion := &domain.Notificacion{
			UsuarioID: nuevoResponsableID,
			TicketID:  ticketID,
			Tipo:      domain.TipoNotificacionAsignado,
			Leida:     false,
		}
		if err := reposTx.Notificacion.Crear(ctx, notificacion); err != nil {
			return err
		}
		responsableAnteriorID = copiaResponsableAnterior
		return nil
	})
	return responsableAnteriorID, err
}

// seleccionarResponsableRoundRobin elige al usuario con menos tickets asignados.
// Si están empatados, devuelve el primero. Si la lista está vacía, devuelve ErrSinUsuariosDisponibles.
func seleccionarResponsableRoundRobin(ctx context.Context, usuarios []domain.Usuario, ticketRepo repository.TicketRepository) (string, error) {
	if len(usuarios) == 0 {
		return "", errores.ErrSinUsuariosDisponibles
	}
	menorCantidad := -1
	var responsableID string
	for _, u := range usuarios {
		tickets, err := ticketRepo.ListarPorResponsable(ctx, u.ID)
		if err != nil {
			return "", err
		}
		cant := len(tickets)
		if menorCantidad < 0 || cant < menorCantidad {
			menorCantidad = cant
			responsableID = u.ID
		}
	}
	return responsableID, nil
}
