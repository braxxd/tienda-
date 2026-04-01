// Package handler contiene los handlers HTTP que reciben servicios inyectados.
//
// Este archivo define el router chi con rutas agrupadas (6.10).

package handler

import (
	"net/http"

	"sistema-tickets/backend/internal/ratelimit"

	"github.com/go-chi/chi/v5"
)

// NewRouter crea el router chi con rutas agrupadas bajo /api (6.10, Fase 8).
func NewRouter(h *Handler, jwtSecret, corsOrigin string, corsAllowCredentials bool, loginLimit ratelimit.Limiter) http.Handler {
	r := chi.NewRouter()
	r.Use(func(next http.Handler) http.Handler { return CORS(corsOrigin, corsAllowCredentials, next) })
	r.Use(Logging)
	r.Use(Recover)
	r.Use(func(next http.Handler) http.Handler { return RequireAuth(jwtSecret, next) })
	r.Get("/", h.handleRoot)
	r.Route("/api", func(r chi.Router) {
		r.Get("/", h.handleRoot)
		r.Get("/health", h.handleHealth)
		r.Route("/auth", func(r chi.Router) {
			// Rate limit solo en login: middleware antes de handleLogin (sin leer body → antes de bcrypt).
			r.With(LoginRateLimit(loginLimit, h.trustedProxyHeaders)).Post("/login", h.handleLogin)
			r.Post("/refresh", h.handleRefresh)
			r.Post("/logout", h.handleLogout)
		})
		r.Route("/usuarios", func(r chi.Router) {
			r.Get("/", h.handleListarUsuarios)
			r.Post("/", h.handleCrearUsuario)
			r.Get("/{id}", h.handleObtenerUsuarioRoute)
			r.Put("/{id}", h.handleActualizarUsuarioRoute)
		})
		r.Route("/departamentos", func(r chi.Router) {
			r.Get("/", h.handleListarDepartamentos)
			r.Get("/{id}", h.handleObtenerDepartamentoRoute)
		})
		r.Route("/tickets", func(r chi.Router) {
			r.Get("/", h.handleListarTicketsRoute)
			r.Get("/resumen", h.handleResumenTicketsRoute)
			r.Get("/metricas/altas-por-dia", h.handleAltasPorDiaRoute)
			r.Post("/", h.handleCrearTicketRoute)
			r.Get("/{id}", h.handleObtenerTicketRoute)
			r.Patch("/{id}/estado", h.handleCambiarEstadoRoute)
			r.Patch("/{id}/reasignar", h.handleReasignarRoute)
			r.Get("/{id}/mensajes", h.handleListarMensajesRoute)
			r.Post("/{id}/mensajes", h.handleCrearMensajeRoute)
			r.Post("/{id}/adjuntos", h.handleSubirAdjuntoTicketRoute)
			r.Post("/{id}/mensajes/{mensajeId}/adjuntos", h.handleSubirAdjuntoMensajeRoute)
		})
		r.Get("/adjuntos/{id}", h.handleDescargarAdjuntoRoute)
		r.Route("/notificaciones", func(r chi.Router) {
			r.Get("/", h.handleListarNotificacionesRoute)
			r.Patch("/leer-todas", h.handleMarcarTodasComoLeidasRoute)
			r.Patch("/{id}/leida", h.handleMarcarComoLeidaRoute)
		})
		// GET /api/auditoria: misma pila que el resto (CORS, Logging, Recover, RequireAuth → JWT).
		// El rol administrador se exige en handleListarAuditoria (verificarAdmin + servicio).
		r.Get("/auditoria", h.handleListarAuditoria)
	})
	return r
}
