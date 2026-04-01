package domain

// PuedeActuarComoEquipoImagen indica si un usuario con rol Imagen puede actuar en un ticket
// en nombre del equipo: pertenece al departamento Imagen, el ticket tiene responsable asignado
// y ese responsable pertenece al mismo departamento Imagen (misma cola de trabajo).
//
// departamentoImagenID debe ser el id del departamento con es_imagen en BD (quien llama lo resuelve, p. ej. Departamento.ObtenerDepartamentoImagen).
// responsableDelTicket es el usuario cargado cuyo id coincide con ticket.ResponsableID; si no se ha cargado, pasar nil y la función devuelve false.
func PuedeActuarComoEquipoImagen(usuario *Usuario, ticket *Ticket, responsableDelTicket *Usuario, departamentoImagenID string) bool {
	if usuario == nil || ticket == nil {
		return false
	}
	if departamentoImagenID == "" {
		return false
	}
	if usuario.Rol != RolImagen {
		return false
	}
	if usuario.DepartamentoID != departamentoImagenID {
		return false
	}
	if ticket.ResponsableID == nil || *ticket.ResponsableID == "" {
		return false
	}
	if responsableDelTicket == nil {
		return false
	}
	if responsableDelTicket.ID != *ticket.ResponsableID {
		return false
	}
	if responsableDelTicket.DepartamentoID != departamentoImagenID {
		return false
	}
	return true
}
