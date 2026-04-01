// Package handler contiene validación de entradas (body, query, params) para devolver 400 con mensajes claros (Fase 9).

package handler

import (
	"regexp"
	"strings"

	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
)

// Formato UUID: 8-4-4-4-12 caracteres hex (ej. 550e8400-e29b-41d4-a716-446655440000).
var reUUID = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

// ErrEntrada crea un error con mensaje claro para el cliente (400).
func ErrEntrada(mensaje string) error {
	return &errores.ErrConMensaje{Err: errores.ErrEntradaInvalida, Mensaje: mensaje}
}

// ValidarUUID devuelve error si id no tiene formato UUID válido.
func ValidarUUID(id, nombreCampo string) error {
	if id == "" {
		return ErrEntrada(nombreCampo + " es obligatorio")
	}
	if !reUUID.MatchString(id) {
		return ErrEntrada(nombreCampo + " tiene formato inválido")
	}
	return nil
}

// ValidarCampoObligatorio devuelve error si valor está vacío (tras trim).
func ValidarCampoObligatorio(valor, nombreCampo string) error {
	if strings.TrimSpace(valor) == "" {
		return ErrEntrada(nombreCampo + " es obligatorio")
	}
	return nil
}

var estadosTicketValidos = map[domain.EstadoTicket]bool{
	domain.EstadoPendiente:  true,
	domain.EstadoEnProceso:  true,
	domain.EstadoFinalizado: true,
	domain.EstadoCancelado:  true,
}

// ValidarEstadoTicket devuelve error si estado no es válido.
func ValidarEstadoTicket(estado domain.EstadoTicket) error {
	if estado == "" {
		return ErrEntrada("estado es obligatorio")
	}
	if !estadosTicketValidos[estado] {
		return ErrEntrada("estado no válido (pendiente, en_proceso, finalizado, cancelado)")
	}
	return nil
}

var tiposSolicitudValidos = map[domain.TipoSolicitud]bool{
	domain.TipoSolicitudVerificacionEstudio:    true,
	domain.TipoSolicitudValidacionReporte:     true,
	domain.TipoSolicitudAnulacionFactura:      true,
	domain.TipoSolicitudValidacionSeguro:      true,
	domain.TipoSolicitudCorreccionAdministrativa: true,
	domain.TipoSolicitudOtro:                  true,
}

// ValidarTipoSolicitud devuelve error si tipo no es válido.
func ValidarTipoSolicitud(tipo domain.TipoSolicitud) error {
	if tipo == "" {
		return ErrEntrada("tipoSolicitud es obligatorio")
	}
	if !tiposSolicitudValidos[tipo] {
		return ErrEntrada("tipoSolicitud no válido")
	}
	return nil
}

var rolesValidos = map[domain.RolUsuario]bool{
	domain.RolAdministrador: true,
	domain.RolSolicitante:   true,
	domain.RolImagen:       true,
}

// ValidarRol devuelve error si rol no es válido.
func ValidarRol(rol domain.RolUsuario) error {
	if rol == "" {
		return ErrEntrada("rol es obligatorio")
	}
	if !rolesValidos[rol] {
		return ErrEntrada("rol no válido (administrador, solicitante, imagen)")
	}
	return nil
}

// ValidarLoginInput valida email y contraseña.
func ValidarLoginInput(email, contraseña string) error {
	if err := ValidarCampoObligatorio(email, "email"); err != nil {
		return err
	}
	if err := ValidarCampoObligatorio(contraseña, "contraseña"); err != nil {
		return err
	}
	return nil
}

// ValidarRefreshInput valida refreshToken.
func ValidarRefreshInput(refreshToken string) error {
	return ValidarCampoObligatorio(refreshToken, "refreshToken")
}

// ValidarCrearUsuarioInput valida los campos de creación de usuario, incluida la contraseña obligatoria.
// Devuelve la contraseña en claro solo para hashear en el handler; no registrar ni persistir en claro.
func ValidarCrearUsuarioInput(input CrearUsuarioInput) (contraseñaPlana string, err error) {
	if err := ValidarCampoObligatorio(input.Nombre, "nombre"); err != nil {
		return "", err
	}
	if err := ValidarCampoObligatorio(input.Email, "email"); err != nil {
		return "", err
	}
	if err := ValidarUUID(input.DepartamentoID, "departamentoId"); err != nil {
		return "", err
	}
	if err := ValidarRol(input.Rol); err != nil {
		return "", err
	}
	plain, err := contraseñaCreaciónDesdeCampos(input.Contraseña, input.Password)
	if err != nil {
		return "", err
	}
	if err := ValidarPoliticaContraseñaUsuario(plain); err != nil {
		return "", err
	}
	return plain, nil
}

// ValidarActualizarUsuarioInput valida campos de actualización y, si vienen, la nueva contraseña.
// Si actualizarHash es true, nuevaContraseñaPlana está lista para HashearContraseña; si no, no debe tocarse el hash en BD.
func ValidarActualizarUsuarioInput(input ActualizarUsuarioInput) (nuevaContraseñaPlana string, actualizarHash bool, err error) {
	if err := ValidarCampoObligatorio(input.Nombre, "nombre"); err != nil {
		return "", false, err
	}
	if err := ValidarCampoObligatorio(input.Email, "email"); err != nil {
		return "", false, err
	}
	if err := ValidarUUID(input.DepartamentoID, "departamentoId"); err != nil {
		return "", false, err
	}
	if err := ValidarRol(input.Rol); err != nil {
		return "", false, err
	}
	return nuevaContraseñaActualizaciónOpcional(input.NuevaContraseña, input.Password)
}

// validarCrearTicketInputCamposBase valida tipo y descripción (solicitante y administrador).
func validarCrearTicketInputCamposBase(input CrearTicketInput) error {
	if err := ValidarTipoSolicitud(input.TipoSolicitud); err != nil {
		return err
	}
	return ValidarCampoObligatorio(input.Descripcion, "descripcion")
}

// ValidarCrearTicketInputSolicitante valida el body cuando el creador es solicitante: no exige
// departamentoSolicitanteId (el handler lo toma del usuario en BD).
func ValidarCrearTicketInputSolicitante(input CrearTicketInput) error {
	return validarCrearTicketInputCamposBase(input)
}

// ValidarCrearTicketInputAdministrador valida el body cuando el creador es administrador:
// incluye departamentoSolicitanteId (UUID).
func ValidarCrearTicketInputAdministrador(input CrearTicketInput) error {
	if err := validarCrearTicketInputCamposBase(input); err != nil {
		return err
	}
	return ValidarUUID(input.DepartamentoSolicitanteID, "departamentoSolicitanteId")
}

// ValidarCambiarEstadoInput valida el estado.
func ValidarCambiarEstadoInput(input CambiarEstadoInput) error {
	return ValidarEstadoTicket(input.Estado)
}

// ValidarReasignarInput valida responsableId.
func ValidarReasignarInput(input ReasignarInput) error {
	return ValidarUUID(input.ResponsableID, "responsableId")
}

// ValidarCrearMensajeInput valida contenido.
func ValidarCrearMensajeInput(input CrearMensajeInput) error {
	return ValidarCampoObligatorio(input.Contenido, "contenido")
}

// ValidarTicketFiltrosQuery valida los query params de GET /tickets.
func ValidarTicketFiltrosQuery(estado, tipoSolicitud, departamentoID, usuarioCreadorID, responsableID string) error {
	if estado != "" {
		if !estadosTicketValidos[domain.EstadoTicket(estado)] {
			return ErrEntrada("estado no válido (pendiente, en_proceso, finalizado, cancelado)")
		}
	}
	if tipoSolicitud != "" {
		if !tiposSolicitudValidos[domain.TipoSolicitud(tipoSolicitud)] {
			return ErrEntrada("tipo_solicitud no válido")
		}
	}
	if departamentoID != "" && !reUUID.MatchString(departamentoID) {
		return ErrEntrada("departamento_solicitante_id tiene formato inválido")
	}
	if usuarioCreadorID != "" && !reUUID.MatchString(usuarioCreadorID) {
		return ErrEntrada("usuario_creador_id tiene formato inválido")
	}
	if responsableID != "" && !reUUID.MatchString(responsableID) {
		return ErrEntrada("responsable_id tiene formato inválido")
	}
	return nil
}
