// Package handler contiene los handlers HTTP que reciben servicios inyectados.
//
// Este archivo reexporta lectura del contexto de autenticación (6.3); los valores los fija RequireAuth
// mediante internal/authctx.

package handler

import (
	"context"

	"sistema-tickets/backend/internal/authctx"
)

// UsuarioIDDesdeContext devuelve el usuarioID del contexto (establecido por RequireAuth).
// El segundo valor es false si no hay usuario autenticado.
func UsuarioIDDesdeContext(ctx context.Context) (string, bool) {
	return authctx.UsuarioIDDesdeContext(ctx)
}

// RolDesdeContext devuelve el rol del usuario del contexto (establecido por RequireAuth).
// El segundo valor es false si no hay rol en el contexto (ej. rutas públicas).
func RolDesdeContext(ctx context.Context) (string, bool) {
	return authctx.RolDesdeContext(ctx)
}
