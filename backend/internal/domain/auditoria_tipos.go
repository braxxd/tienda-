// Package domain define los tipos de dominio del sistema de tickets.
//
// Este archivo define las constantes de tipo_accion para la tabla auditoria (5.10.3).
// Se usan al llamar a AuditoriaService.Registrar desde los handlers.

package domain

// Constantes de tipo_accion para auditoría. Valores almacenados en auditoria.tipo_accion (VARCHAR).
const (
	TipoAccionLogin           = "login"
	TipoAccionLoginFallido    = "login_fallido"
	TipoAccionLogout          = "logout"
	TipoAccionAltaUsuario     = "alta_usuario"
	TipoAccionActualizarUsuario = "actualizar_usuario"
	TipoAccionDesactivarUsuario = "desactivar_usuario"
	TipoAccionCrearTicket     = "crear_ticket"
	TipoAccionCambiarEstado   = "cambiar_estado"
	TipoAccionReasignar       = "reasignar"
	TipoAccionCrearMensaje    = "crear_mensaje"
)

// Acciones auditadas por módulo:
//
//   - Autenticación: login (éxito), login_fallido, logout
//   - Usuarios: alta_usuario, actualizar_usuario, desactivar_usuario
//   - Tickets: crear_ticket, cambiar_estado, reasignar
//   - Mensajes: crear_mensaje → entidad "mensaje", entidad_id = id del mensaje (trazabilidad); detalles incluyen ticket_id.
//
// Entidad y entidad_id se usan para referenciar el recurso afectado (ej. entidad="ticket", entidad_id=uuid).
// Detalles (JSONB) puede incluir IP, user_agent, estado_anterior/nuevo, etc.
