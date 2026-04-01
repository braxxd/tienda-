// Package handler contiene los handlers HTTP que reciben servicios inyectados.
//
// Este archivo define los handlers de notificaciones (6.9).

package handler

import (
	"net/http"
	"strings"

	"sistema-tickets/backend/internal/errores"
)

func (h *Handler) handleNotificaciones(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	if r.URL.Path == "/notificaciones" {
		if r.Method != http.MethodGet {
			_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
			return
		}
		soloNoLeidas := r.URL.Query().Get("solo_no_leidas") == "true"
		h.handleListarNotificaciones(w, r, usuarioID, soloNoLeidas)
		return
	}
	if r.URL.Path == "/notificaciones/leer-todas" {
		if r.Method != http.MethodPatch {
			_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
			return
		}
		h.handleMarcarTodasComoLeidas(w, r, usuarioID)
		return
	}
	if strings.HasPrefix(r.URL.Path, "/notificaciones/") && strings.HasSuffix(r.URL.Path, "/leida") {
		resto := strings.TrimPrefix(r.URL.Path, "/notificaciones/")
		resto = strings.TrimSuffix(resto, "/leida")
		if resto != "" && resto != "leer-todas" {
			if r.Method == http.MethodPatch {
				h.handleMarcarComoLeida(w, r, resto, usuarioID)
				return
			}
		}
	}
	_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
}

func (h *Handler) handleListarNotificaciones(w http.ResponseWriter, r *http.Request, usuarioID string, soloNoLeidas bool) {
	lista, err := h.svc.Notificacion.ListarPorUsuario(r.Context(), usuarioID, soloNoLeidas)
	if err != nil {
		ResponderError(w, err)
		return
	}
	_ = ResponderJSON(w, http.StatusOK, lista)
}

func (h *Handler) handleMarcarComoLeida(w http.ResponseWriter, r *http.Request, notificacionID string, usuarioID string) {
	if err := h.svc.Notificacion.MarcarComoLeida(r.Context(), notificacionID, usuarioID); err != nil {
		ResponderError(w, err)
		return
	}
	_ = ResponderJSON(w, http.StatusOK, map[string]bool{"leida": true})
}

func (h *Handler) handleMarcarTodasComoLeidas(w http.ResponseWriter, r *http.Request, usuarioID string) {
	if err := h.svc.Notificacion.MarcarTodasComoLeidas(r.Context(), usuarioID); err != nil {
		ResponderError(w, err)
		return
	}
	_ = ResponderJSON(w, http.StatusOK, map[string]string{"mensaje": "todas marcadas como leídas"})
}
