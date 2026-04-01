// Package domain define los tipos de dominio del sistema de tickets.
//
// Este archivo define las estructuras de detalles (JSONB) para cada tipo de acción
// de auditoría (5.10.4). Usar json.Marshal para generar []byte antes de guardar.

package domain

import "encoding/json"

// DetallesLogin se usa con TipoAccionLogin y TipoAccionLoginFallido.
// Ejemplo JSON: {"ip": "...", "user_agent": "..."}
type DetallesLogin struct {
	IP        string `json:"ip"`
	UserAgent string `json:"user_agent"`
}

// DetallesLogout se usa con TipoAccionLogout.
// Ejemplo JSON: {"ip": "..."}
type DetallesLogout struct {
	IP string `json:"ip"`
}

// DetallesAltaUsuario se usa con TipoAccionAltaUsuario.
// Ejemplo JSON: {"email": "...", "rol": "..."}
type DetallesAltaUsuario struct {
	Email string     `json:"email"`
	Rol   RolUsuario `json:"rol"`
}

// DetallesActualizarUsuario se usa con TipoAccionActualizarUsuario.
// Campos opcionales según lo que se modificó.
type DetallesActualizarUsuario struct {
	Email  *string     `json:"email,omitempty"`
	Rol    *RolUsuario `json:"rol,omitempty"`
	Nombre *string     `json:"nombre,omitempty"`
}

// DetallesCrearTicket se usa con TipoAccionCrearTicket.
type DetallesCrearTicket struct {
	TicketID string `json:"ticket_id"`
}

// DetallesCambiarEstado se usa con TipoAccionCambiarEstado.
// IP y UserAgent opcionales; mismos nombres JSON que DetallesLogin (paridad auditoría HTTP).
type DetallesCambiarEstado struct {
	EstadoAnterior string `json:"estado_anterior"`
	EstadoNuevo    string `json:"estado_nuevo"`
	IP             string `json:"ip,omitempty"`
	UserAgent      string `json:"user_agent,omitempty"`
}

// DetallesReasignar se usa con TipoAccionReasignar.
type DetallesReasignar struct {
	ResponsableAnteriorID *string `json:"responsable_anterior_id,omitempty"`
	ResponsableNuevoID    string  `json:"responsable_nuevo_id"`
	IP                    string  `json:"ip,omitempty"`
	UserAgent             string  `json:"user_agent,omitempty"`
}

// DetallesCrearMensaje se usa con TipoAccionCrearMensaje.
// LongitudContenido es el número de runas UTF-8 (no se persiste el texto del mensaje).
// IP y UserAgent opcionales, paridad con otras acciones HTTP auditadas.
type DetallesCrearMensaje struct {
	TicketID          string `json:"ticket_id"`
	MensajeID         string `json:"mensaje_id"`
	LongitudContenido int    `json:"longitud_contenido"`
	IP                string `json:"ip,omitempty"`
	UserAgent         string `json:"user_agent,omitempty"`
}

// MarshalDetalles convierte una estructura de detalles a []byte para AuditoriaInput.Detalles.
// Usar json.Marshal directamente también es válido.
func MarshalDetalles(v interface{}) ([]byte, error) {
	return json.Marshal(v)
}
