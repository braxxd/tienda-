// Package handler contiene los handlers HTTP que reciben servicios inyectados (5.11.3).
package handler

import (
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
	"sistema-tickets/backend/internal/netip"
	"sistema-tickets/backend/internal/service"
)

// Handler agrupa los handlers HTTP con acceso a servicios y pool (5.11.3).
// Las rutas concretas (auth, tickets, etc.) se añadirán en el router.
type Handler struct {
	svc                 *service.Services
	pool                *pgxpool.Pool
	trustedProxyHeaders bool
}

// NewHandler crea un Handler con servicios y pool inyectados.
// trustedProxyHeaders: si es true, la IP del cliente puede leerse de cabeceras de proxy (solo detrás de un proxy de confianza).
func NewHandler(svc *service.Services, pool *pgxpool.Pool, trustedProxyHeaders bool) *Handler {
	return &Handler{
		svc:                 svc,
		pool:                pool,
		trustedProxyHeaders: trustedProxyHeaders,
	}
}

// ipCliente devuelve la IP del cliente (Fase 4: según TRUST_PROXY_HEADERS).
func (h *Handler) ipCliente(r *http.Request) string {
	return netip.ClientIP(r, h.trustedProxyHeaders)
}

// ServeHTTP implementa http.Handler. Enruta según r.URL.Path (6.2).
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	switch r.URL.Path {
	case "/":
		h.handleRoot(w, r)
		return
	case "/health":
		h.handleHealth(w, r)
		return
	case "/auth/login":
		h.handleLogin(w, r)
		return
	case "/auth/refresh":
		h.handleRefresh(w, r)
		return
	case "/auth/logout":
		h.handleLogout(w, r)
		return
	}
	if r.URL.Path == "/usuarios" || strings.HasPrefix(r.URL.Path, "/usuarios/") {
		h.handleUsuarios(w, r)
		return
	}
	if r.URL.Path == "/departamentos" || strings.HasPrefix(r.URL.Path, "/departamentos/") {
		h.handleDepartamentos(w, r)
		return
	}
	if r.URL.Path == "/tickets" || strings.HasPrefix(r.URL.Path, "/tickets/") {
		h.handleTickets(w, r)
		return
	}
	if r.URL.Path == "/adjuntos" || strings.HasPrefix(r.URL.Path, "/adjuntos/") {
		h.handleAdjuntos(w, r)
		return
	}
	if r.URL.Path == "/notificaciones" || strings.HasPrefix(r.URL.Path, "/notificaciones/") {
		h.handleNotificaciones(w, r)
		return
	}
	http.NotFound(w, r)
}

func (h *Handler) handleRoot(w http.ResponseWriter, _ *http.Request) {
	w.WriteHeader(http.StatusOK)
	w.Write([]byte("OK"))
}

func (h *Handler) handleHealth(w http.ResponseWriter, r *http.Request) {
	_, err := h.pool.Exec(r.Context(), "SELECT 1")
	if err != nil {
		w.WriteHeader(http.StatusServiceUnavailable)
		w.Write([]byte("BD no disponible"))
		return
	}
	w.WriteHeader(http.StatusOK)
	w.Write([]byte("OK"))
}
