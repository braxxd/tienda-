// Package handler contiene los handlers HTTP que reciben servicios inyectados.
//
// Este archivo define los handlers de departamentos (6.5). Público o autenticado.

package handler

import (
	"net/http"
	"strings"

	"sistema-tickets/backend/internal/errores"
)

func (h *Handler) handleDepartamentos(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path == "/departamentos" {
		if r.Method != http.MethodGet {
			_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
			return
		}
		h.handleListarDepartamentos(w, r)
		return
	}
	if strings.HasPrefix(r.URL.Path, "/departamentos/") {
		if r.Method != http.MethodGet {
			_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
			return
		}
		departamentoID := strings.TrimPrefix(r.URL.Path, "/departamentos/")
		if departamentoID == "" {
			ResponderError(w, errores.ErrEntradaInvalida)
			return
		}
		h.handleObtenerDepartamento(w, r, departamentoID)
		return
	}
	http.NotFound(w, r)
}

func (h *Handler) handleListarDepartamentos(w http.ResponseWriter, r *http.Request) {
	lista, err := h.svc.Departamento.Listar(r.Context())
	if err != nil {
		ResponderError(w, err)
		return
	}
	_ = ResponderJSON(w, http.StatusOK, lista)
}

func (h *Handler) handleObtenerDepartamento(w http.ResponseWriter, r *http.Request, departamentoID string) {
	d, err := h.svc.Departamento.ObtenerPorID(r.Context(), departamentoID)
	if err != nil {
		ResponderError(w, err)
		return
	}
	if d == nil {
		ResponderError(w, errores.ErrNoEncontrado)
		return
	}
	_ = ResponderJSON(w, http.StatusOK, d)
}
