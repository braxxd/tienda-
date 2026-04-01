// Package authctx centraliza claves y lectura del contexto de autenticación (JWT → contexto).
// Lo usan middleware, handlers y servicios que deben alinear la autorización con RequireAuth.
package authctx

import "context"

type claveContexto int

const (
	claveUsuarioID claveContexto = iota
	claveRol
)

// ContextoConAutenticacion devuelve un contexto con usuarioID y rol (lo establece RequireAuth).
func ContextoConAutenticacion(parent context.Context, usuarioID, rol string) context.Context {
	ctx := context.WithValue(parent, claveUsuarioID, usuarioID)
	return context.WithValue(ctx, claveRol, rol)
}

// UsuarioIDDesdeContext devuelve el usuarioID del contexto. El segundo valor es false si no hay.
func UsuarioIDDesdeContext(ctx context.Context) (string, bool) {
	v := ctx.Value(claveUsuarioID)
	if v == nil {
		return "", false
	}
	s, ok := v.(string)
	return s, ok
}

// RolDesdeContext devuelve el rol del contexto. El segundo valor es false si no hay rol en el contexto.
func RolDesdeContext(ctx context.Context) (string, bool) {
	v := ctx.Value(claveRol)
	if v == nil {
		return "", false
	}
	s, ok := v.(string)
	return s, ok
}
