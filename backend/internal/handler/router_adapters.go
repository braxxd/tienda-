// Package handler contiene adaptadores para el router chi (6.10).
// Extraen parámetros de URL y contexto y delegan en los handlers internos.

package handler

import (
	"net/http"

	"sistema-tickets/backend/internal/errores"

	"github.com/go-chi/chi/v5"
)

// Adaptadores para usuarios (chi extrae {id}). Requieren rol admin.
// Un usuario no administrador no puede usar GET/PUT /api/usuarios/{id} como perfil propio sin otro endpoint o reglas distintas (Fase 4.1).
func (h *Handler) handleObtenerUsuarioRoute(w http.ResponseWriter, r *http.Request) {
	if err := verificarAdmin(h, r); err != nil {
		ResponderError(w, err)
		return
	}
	usuarioID := chi.URLParam(r, "id")
	if err := ValidarUUID(usuarioID, "id"); err != nil {
		ResponderError(w, err)
		return
	}
	h.handleObtenerUsuario(w, r, usuarioID)
}

func (h *Handler) handleActualizarUsuarioRoute(w http.ResponseWriter, r *http.Request) {
	if err := verificarAdmin(h, r); err != nil {
		ResponderError(w, err)
		return
	}
	usuarioID := chi.URLParam(r, "id")
	if err := ValidarUUID(usuarioID, "id"); err != nil {
		ResponderError(w, err)
		return
	}
	h.handleActualizarUsuario(w, r, usuarioID)
}

// Adaptadores para departamentos.
func (h *Handler) handleObtenerDepartamentoRoute(w http.ResponseWriter, r *http.Request) {
	departamentoID := chi.URLParam(r, "id")
	if err := ValidarUUID(departamentoID, "id"); err != nil {
		ResponderError(w, err)
		return
	}
	h.handleObtenerDepartamento(w, r, departamentoID)
}

// Adaptadores para tickets (usuarioID desde contexto).
func (h *Handler) handleListarTicketsRoute(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	h.handleListarTickets(w, r, usuarioID)
}

func (h *Handler) handleResumenTicketsRoute(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	h.handleResumenTickets(w, r, usuarioID)
}

func (h *Handler) handleAltasPorDiaRoute(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	h.handleAltasPorDiaTickets(w, r, usuarioID)
}

func (h *Handler) handleCrearTicketRoute(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	if err := verificarSolicitanteOAdmin(h, r); err != nil {
		ResponderError(w, err)
		return
	}
	h.handleCrearTicket(w, r, usuarioID)
}

func (h *Handler) handleObtenerTicketRoute(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	ticketID := chi.URLParam(r, "id")
	if err := ValidarUUID(ticketID, "id"); err != nil {
		ResponderError(w, err)
		return
	}
	h.handleObtenerTicket(w, r, ticketID, usuarioID)
}

func (h *Handler) handleCambiarEstadoRoute(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	ticketID := chi.URLParam(r, "id")
	if err := ValidarUUID(ticketID, "id"); err != nil {
		ResponderError(w, err)
		return
	}
	h.handleCambiarEstado(w, r, ticketID, usuarioID)
}

func (h *Handler) handleReasignarRoute(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	if err := verificarAdmin(h, r); err != nil {
		ResponderError(w, err)
		return
	}
	ticketID := chi.URLParam(r, "id")
	if err := ValidarUUID(ticketID, "id"); err != nil {
		ResponderError(w, err)
		return
	}
	h.handleReasignar(w, r, ticketID, usuarioID)
}

// Adaptadores para mensajes.
func (h *Handler) handleListarMensajesRoute(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	ticketID := chi.URLParam(r, "id")
	if err := ValidarUUID(ticketID, "id"); err != nil {
		ResponderError(w, err)
		return
	}
	h.handleListarMensajes(w, r, ticketID, usuarioID)
}

func (h *Handler) handleCrearMensajeRoute(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	ticketID := chi.URLParam(r, "id")
	if err := ValidarUUID(ticketID, "id"); err != nil {
		ResponderError(w, err)
		return
	}
	h.handleCrearMensaje(w, r, ticketID, usuarioID)
}

// Adaptadores para adjuntos.
func (h *Handler) handleSubirAdjuntoTicketRoute(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	ticketID := chi.URLParam(r, "id")
	if err := ValidarUUID(ticketID, "id"); err != nil {
		ResponderError(w, err)
		return
	}
	h.handleSubirAdjuntoTicket(w, r, ticketID, usuarioID)
}

func (h *Handler) handleSubirAdjuntoMensajeRoute(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	ticketID := chi.URLParam(r, "id")
	mensajeID := chi.URLParam(r, "mensajeId")
	if err := ValidarUUID(ticketID, "id"); err != nil {
		ResponderError(w, err)
		return
	}
	if err := ValidarUUID(mensajeID, "mensajeId"); err != nil {
		ResponderError(w, err)
		return
	}
	h.handleSubirAdjuntoMensaje(w, r, ticketID, mensajeID, usuarioID)
}

func (h *Handler) handleDescargarAdjuntoRoute(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	adjuntoID := chi.URLParam(r, "id")
	if err := ValidarUUID(adjuntoID, "id"); err != nil {
		ResponderError(w, err)
		return
	}
	h.handleDescargarAdjunto(w, r, adjuntoID, usuarioID)
}

// Adaptadores para notificaciones.
func (h *Handler) handleListarNotificacionesRoute(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	soloNoLeidas := r.URL.Query().Get("solo_no_leidas") == "true"
	h.handleListarNotificaciones(w, r, usuarioID, soloNoLeidas)
}

func (h *Handler) handleMarcarTodasComoLeidasRoute(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	h.handleMarcarTodasComoLeidas(w, r, usuarioID)
}

func (h *Handler) handleMarcarComoLeidaRoute(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	notificacionID := chi.URLParam(r, "id")
	if err := ValidarUUID(notificacionID, "id"); err != nil {
		ResponderError(w, err)
		return
	}
	h.handleMarcarComoLeida(w, r, notificacionID, usuarioID)
}
