// Package handler contiene los handlers HTTP que reciben servicios inyectados.
//
// Este archivo define los handlers de mensajes (6.7).

package handler

import (
	"net/http"
	"unicode/utf8"

	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/service"
)

// CrearMensajeInput es el body de POST /tickets/:id/mensajes.
type CrearMensajeInput struct {
	Contenido string `json:"contenido"`
}

func (h *Handler) handleListarMensajes(w http.ResponseWriter, r *http.Request, ticketID string, usuarioID string) {
	lista, err := h.svc.Mensaje.ListarPorTicket(r.Context(), ticketID, usuarioID)
	if err != nil {
		ResponderError(w, err)
		return
	}
	_ = ResponderJSON(w, http.StatusOK, lista)
}

func (h *Handler) handleCrearMensaje(w http.ResponseWriter, r *http.Request, ticketID string, usuarioID string) {
	var input CrearMensajeInput
	if err := ParsearJSON(r, &input); err != nil {
		ResponderError(w, err)
		return
	}
	if err := ValidarCrearMensajeInput(input); err != nil {
		ResponderError(w, err)
		return
	}
	mensaje, err := h.svc.Mensaje.Crear(r.Context(), ticketID, usuarioID, input.Contenido)
	if err != nil {
		ResponderError(w, err)
		return
	}
	registrarAuditoriaCrearMensaje(h, r, usuarioID, ticketID, mensaje.ID, input.Contenido)
	_ = ResponderJSON(w, http.StatusCreated, mensaje)
}

// registrarAuditoriaCrearMensaje registra tras Mensaje.Crear sin error.
// Convención: entidad "mensaje" y entidad_id = mensaje.ID; detalles llevan ticket_id, mensaje_id y longitud_contenido (runas), sin el texto.
func registrarAuditoriaCrearMensaje(
	h *Handler,
	r *http.Request,
	usuarioID string,
	ticketID string,
	mensajeID string,
	contenido string,
) {
	detalles, _ := domain.MarshalDetalles(domain.DetallesCrearMensaje{
		TicketID:          ticketID,
		MensajeID:         mensajeID,
		LongitudContenido: utf8.RuneCountInString(contenido),
		IP:                h.ipCliente(r),
		UserAgent:         r.UserAgent(),
	})
	entidad := "mensaje"
	mid := mensajeID
	_ = h.svc.Auditoria.Registrar(r.Context(), service.AuditoriaInput{
		TipoAccion: domain.TipoAccionCrearMensaje,
		UsuarioID:  &usuarioID,
		Entidad:    &entidad,
		EntidadID:  &mid,
		Detalles:   detalles,
	})
}
