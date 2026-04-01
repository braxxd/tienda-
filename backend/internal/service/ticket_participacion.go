package service

import (
	"context"

	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/repository"
)

// ticketEnColaDepartamentoImagenVisiblePara indica si el ticket estaría en el listado GET tickets del usuario rol imagen
// (misma regla que TicketService.Listar + ListarPorDepartamentoImagen: responsable asignado al dept. Imagen canónico
// y el usuario pertenece a ese mismo departamento).
func ticketEnColaDepartamentoImagenVisiblePara(ctx context.Context, repos *repository.Repositories, ticket *domain.Ticket, usuario *domain.Usuario) (bool, error) {
	if usuario == nil || ticket == nil || usuario.Rol != domain.RolImagen {
		return false, nil
	}
	deptImagen, err := repos.Departamento.ObtenerDepartamentoImagen(ctx)
	if err != nil {
		return false, err
	}
	if deptImagen == nil {
		return false, nil
	}
	if usuario.DepartamentoID != deptImagen.ID {
		return false, nil
	}
	if ticket.ResponsableID == nil || *ticket.ResponsableID == "" {
		return false, nil
	}
	responsable, err := repos.Usuario.ObtenerPorID(ctx, *ticket.ResponsableID)
	if err != nil {
		return false, err
	}
	if responsable == nil {
		return false, nil
	}
	return responsable.DepartamentoID == deptImagen.ID, nil
}

// permisoParticipacionTicket unifica quién puede intervenir en un ticket: conversación (mensajes, adjuntos),
// consulta (ObtenerPorID) y cambio de estado (CambiarEstado), según levantamiento Fase 12.
//
// permitirAdministrador: si es true, un usuario con rol administrador puede actuar aunque no sea creador ni responsable
// (adjuntos, ver ticket, cambiar estado). MensajeService usa false: el admin no escribe en el chat.
//
// La lectura/acción como miembro Imagen usa ticketEnColaDepartamentoImagenVisiblePara (equivalente al criterio de cola, no solo PuedeActuarComoEquipoImagen por nombre).
//
// Devuelve esCreador, esResponsable, esColegaImagen (miembro de cola Imagen que no es creador ni responsable), si está autorizado, y error de BD.
func permisoParticipacionTicket(ctx context.Context, repos *repository.Repositories, ticket *domain.Ticket, usuario *domain.Usuario, permitirAdministrador bool) (esCreador, esResponsable, esColegaImagen bool, autorizado bool, err error) {
	if ticket == nil || usuario == nil {
		return false, false, false, false, nil
	}
	esCreador = ticket.UsuarioCreadorID == usuario.ID
	esResponsable = ticket.ResponsableID != nil && *ticket.ResponsableID == usuario.ID
	if permitirAdministrador && usuario.Rol == domain.RolAdministrador {
		return esCreador, esResponsable, false, true, nil
	}
	if esCreador || esResponsable {
		return esCreador, esResponsable, false, true, nil
	}
	enColaImagen, err := ticketEnColaDepartamentoImagenVisiblePara(ctx, repos, ticket, usuario)
	if err != nil {
		return false, false, false, false, err
	}
	if !enColaImagen {
		return false, false, false, false, nil
	}
	esColegaImagen = !esCreador && !esResponsable
	return esCreador, esResponsable, esColegaImagen, true, nil
}
