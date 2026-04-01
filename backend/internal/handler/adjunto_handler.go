// Package handler contiene los handlers HTTP que reciben servicios inyectados.
//
// Este archivo define los handlers de adjuntos (6.8).

package handler

import (
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
)

func (h *Handler) handleSubirAdjuntoTicket(w http.ResponseWriter, r *http.Request, ticketID string, usuarioID string) {
	if r.Method != http.MethodPost {
		_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
		return
	}
	archivo, encabezado, err := r.FormFile("archivo")
	if err != nil {
		ResponderError(w, errores.ErrEntradaInvalida)
		return
	}
	defer archivo.Close()
	tipoMime := encabezado.Header.Get("Content-Type")
	tipoNorm := domain.NormalizarTipoMime(tipoMime)
	if encabezado.Size >= 0 && encabezado.Size > domain.AdjuntoLimiteMaximoAbsolutoBytes {
		ResponderError(w, errores.ErrEntradaInvalida)
		return
	}
	limitePorTipo := domain.LimiteMaximoBytesAdjuntoPorTipo(tipoNorm)
	if domain.EsTipoMimeAdjuntoPermitido(tipoNorm) && encabezado.Size >= 0 && encabezado.Size > limitePorTipo {
		ResponderError(w, errores.ErrorAdjuntoTamanoExcedeLimite(limitePorTipo))
		return
	}
	adjunto, err := h.svc.Adjunto.Subir(r.Context(), ticketID, nil, usuarioID, encabezado.Filename, archivo, tipoMime, encabezado.Size)
	if err != nil {
		ResponderError(w, err)
		return
	}
	_ = ResponderJSON(w, http.StatusCreated, adjunto)
}

func (h *Handler) handleSubirAdjuntoMensaje(w http.ResponseWriter, r *http.Request, ticketID string, mensajeID string, usuarioID string) {
	if r.Method != http.MethodPost {
		_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
		return
	}
	archivo, encabezado, err := r.FormFile("archivo")
	if err != nil {
		ResponderError(w, errores.ErrEntradaInvalida)
		return
	}
	defer archivo.Close()
	tipoMime := encabezado.Header.Get("Content-Type")
	tipoNorm := domain.NormalizarTipoMime(tipoMime)
	if encabezado.Size >= 0 && encabezado.Size > domain.AdjuntoLimiteMaximoAbsolutoBytes {
		ResponderError(w, errores.ErrEntradaInvalida)
		return
	}
	limitePorTipo := domain.LimiteMaximoBytesAdjuntoPorTipo(tipoNorm)
	if domain.EsTipoMimeAdjuntoPermitido(tipoNorm) && encabezado.Size >= 0 && encabezado.Size > limitePorTipo {
		ResponderError(w, errores.ErrorAdjuntoTamanoExcedeLimite(limitePorTipo))
		return
	}
	mensajeIDPtr := &mensajeID
	adjunto, err := h.svc.Adjunto.Subir(r.Context(), ticketID, mensajeIDPtr, usuarioID, encabezado.Filename, archivo, tipoMime, encabezado.Size)
	if err != nil {
		ResponderError(w, err)
		return
	}
	_ = ResponderJSON(w, http.StatusCreated, adjunto)
}

func (h *Handler) handleAdjuntos(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	adjuntoID := strings.TrimPrefix(r.URL.Path, "/adjuntos/")
	if adjuntoID == r.URL.Path {
		http.NotFound(w, r)
		return
	}
	if adjuntoID == "" {
		ResponderError(w, errores.ErrEntradaInvalida)
		return
	}
	h.handleDescargarAdjunto(w, r, adjuntoID, usuarioID)
}

func (h *Handler) handleDescargarAdjunto(w http.ResponseWriter, r *http.Request, adjuntoID string, usuarioID string) {
	if r.Method != http.MethodGet {
		_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
		return
	}
	adjunto, rutaCompleta, err := h.svc.Adjunto.ObtenerParaDescarga(r.Context(), adjuntoID, usuarioID)
	if err != nil {
		ResponderError(w, err)
		return
	}
	info, err := os.Stat(rutaCompleta)
	if err != nil || !info.Mode().IsRegular() {
		ResponderError(w, errores.ErrNoEncontrado)
		return
	}
	w.Header().Set("Content-Type", adjunto.TipoMime)
	w.Header().Set("Content-Disposition", "inline; filename=\""+filepath.Base(adjunto.NombreArchivo)+"\"")
	w.Header().Set("Content-Length", strconv.FormatInt(adjunto.TamanoBytes, 10))
	http.ServeFile(w, r, rutaCompleta)
}
