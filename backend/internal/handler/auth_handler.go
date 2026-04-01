// Package handler contiene los handlers HTTP que reciben servicios inyectados.
//
// Este archivo define los handlers de autenticación (6.2).

package handler

import (
	"net/http"

	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/service"
)

// LoginInput es el body de POST /auth/login.
type LoginInput struct {
	Email      string `json:"email"`
	Contraseña string `json:"contraseña"`
}

// LoginResponse es la respuesta de login y refresh.
type LoginResponse struct {
	AccessToken  string `json:"accessToken"`
	RefreshToken string `json:"refreshToken"`
}

// RefreshInput es el body de POST /auth/refresh.
type RefreshInput struct {
	RefreshToken string `json:"refreshToken"`
}

// LogoutInput es el body de POST /auth/logout.
type LogoutInput struct {
	RefreshToken string `json:"refreshToken"`
}

// handleLogin: nunca registrar email, contraseña ni hashes; auditoría de fallo solo IP/User-Agent (sin credenciales).
func (h *Handler) handleLogin(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
		return
	}
	var input LoginInput
	if err := ParsearJSON(r, &input); err != nil {
		ResponderError(w, err)
		return
	}
	if err := ValidarLoginInput(input.Email, input.Contraseña); err != nil {
		ResponderError(w, err)
		return
	}
	accessToken, refreshToken, usuarioID, err := h.svc.Auth.Login(r.Context(), input.Email, input.Contraseña)
	if err != nil {
		registrarAuditoriaLoginFallido(h, r)
		ResponderError(w, err)
		return
	}
	registrarAuditoriaLoginExitoso(h, r, usuarioID)
	_ = ResponderJSON(w, http.StatusOK, LoginResponse{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
	})
}

func registrarAuditoriaLoginExitoso(h *Handler, r *http.Request, usuarioID string) {
	detalles, _ := domain.MarshalDetalles(domain.DetallesLogin{
		IP:        h.ipCliente(r),
		UserAgent: r.UserAgent(),
	})
	uid := usuarioID
	_ = h.svc.Auditoria.Registrar(r.Context(), service.AuditoriaInput{
		TipoAccion: domain.TipoAccionLogin,
		UsuarioID:  &uid,
		Detalles:   detalles,
	})
}

func registrarAuditoriaLoginFallido(h *Handler, r *http.Request) {
	detalles, _ := domain.MarshalDetalles(domain.DetallesLogin{
		IP:        h.ipCliente(r),
		UserAgent: r.UserAgent(),
	})
	_ = h.svc.Auditoria.Registrar(r.Context(), service.AuditoriaInput{
		TipoAccion: domain.TipoAccionLoginFallido,
		UsuarioID:  nil,
		Detalles:   detalles,
	})
}

func (h *Handler) handleRefresh(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
		return
	}
	var input RefreshInput
	if err := ParsearJSON(r, &input); err != nil {
		ResponderError(w, err)
		return
	}
	if err := ValidarRefreshInput(input.RefreshToken); err != nil {
		ResponderError(w, err)
		return
	}
	accessToken, refreshToken, err := h.svc.Auth.Refrescar(r.Context(), input.RefreshToken)
	if err != nil {
		ResponderError(w, err)
		return
	}
	_ = ResponderJSON(w, http.StatusOK, LoginResponse{
		AccessToken:  accessToken,
		RefreshToken: refreshToken,
	})
}

func (h *Handler) handleLogout(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
		return
	}
	var input LogoutInput
	if err := ParsearJSON(r, &input); err != nil {
		ResponderError(w, err)
		return
	}
	if err := ValidarRefreshInput(input.RefreshToken); err != nil {
		ResponderError(w, err)
		return
	}
	usuarioID, err := h.svc.Auth.Logout(r.Context(), input.RefreshToken)
	if err != nil {
		ResponderError(w, err)
		return
	}
	if usuarioID != nil {
		detalles, _ := domain.MarshalDetalles(domain.DetallesLogout{IP: h.ipCliente(r)})
		_ = h.svc.Auditoria.Registrar(r.Context(), service.AuditoriaInput{
			TipoAccion: domain.TipoAccionLogout,
			UsuarioID:  usuarioID,
			Detalles:   detalles,
		})
	}
	_ = ResponderJSON(w, http.StatusNoContent, nil)
}

