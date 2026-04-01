// Package handler contiene los handlers HTTP que reciben servicios inyectados.
//
// Este archivo define middlewares (6.1.5, 6.1.6, 6.3).

package handler

import (
	"log"
	"net/http"
	"runtime/debug"
	"strconv"
	"strings"
	"time"

	"sistema-tickets/backend/internal/authctx"
	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/netip"
	"sistema-tickets/backend/internal/ratelimit"

	"github.com/golang-jwt/jwt/v5"
)

// responseWriterWrapper captura el status code y bytes escritos para logging.
type responseWriterWrapper struct {
	http.ResponseWriter
	status int
}

func (w *responseWriterWrapper) WriteHeader(code int) {
	w.status = code
	w.ResponseWriter.WriteHeader(code)
}

func (w *responseWriterWrapper) Status() int {
	if w.status == 0 {
		return http.StatusOK
	}
	return w.status
}

// Logging registra método, ruta, status y duración de cada request (Fase 7).
func Logging(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		inicio := time.Now()
		wrapped := &responseWriterWrapper{ResponseWriter: w, status: 0}
		defer func() {
			duracion := time.Since(inicio)
			status := wrapped.Status()
			log.Printf("%s %s %d %s", r.Method, r.URL.Path, status, duracion)
		}()
		next.ServeHTTP(wrapped, r)
	})
}

// Recover captura panics, registra el stack y responde 500 en JSON (6.1.6, Fase 7).
func Recover(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if rec := recover(); rec != nil {
				log.Printf("panic recuperado: %v\n%s", rec, debug.Stack())
				resp := ErrorResponse{Error: "error interno", Codigo: http.StatusInternalServerError}
				_ = ResponderJSON(w, http.StatusInternalServerError, resp)
			}
		}()
		next.ServeHTTP(w, r)
	})
}

// LoginRateLimit limita solo POST /api/auth/login: usar con r.With(LoginRateLimit(...)).Post("/login", h.handleLogin).
// Se ejecuta antes del handler (no lee el body), así se evita JSON + bcrypt si la IP ya agotó el cupo (Fase 4 paso 4).
// trustedProxyHeaders: misma política que Handler.ipCliente / netip.ClientIP.
func LoginRateLimit(limiter ratelimit.Limiter, trustedProxyHeaders bool) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if limiter == nil {
				next.ServeHTTP(w, r)
				return
			}
			if _, ok := limiter.(ratelimit.NoopLimiter); ok {
				next.ServeHTTP(w, r)
				return
			}
			ok, retryAfter := limiter.Allow(netip.ClientIP(r, trustedProxyHeaders))
			if !ok {
				sec := int(retryAfter.Round(time.Second) / time.Second)
				if sec < 1 {
					sec = 1
				}
				// Segundos hasta el siguiente hueco (RFC 7231); cuerpo JSON vía ResponderError (paso 5 Fase 4).
				w.Header().Set("Retry-After", strconv.Itoa(sec))
				_ = ResponderError(w, errores.ErrDemasiadosIntentos)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// RequireAuth valida el access token JWT y pone usuarioID y rol en el contexto (6.3, Fase 7).
// Las rutas públicas (/, /health, /auth/*) no requieren token; el resto sí.
func RequireAuth(jwtSecret string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !rutaRequiereAuth(r.URL.Path) {
			next.ServeHTTP(w, r)
			return
		}
		token := obtenerBearerToken(r)
		if token == "" {
			_ = ResponderError(w, errores.ErrCredencialesInvalidas)
			return
		}
		usuarioID, rol, err := validarAccessToken(token, jwtSecret)
		if err != nil {
			_ = ResponderError(w, errores.ErrCredencialesInvalidas)
			return
		}
		ctx := authctx.ContextoConAutenticacion(r.Context(), usuarioID, rol)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func rutaRequiereAuth(path string) bool {
	switch path {
	case "/", "/api", "/api/health", "/api/auth/login", "/api/auth/refresh", "/api/auth/logout":
		return false
	}
	if strings.HasPrefix(path, "/api/auth/") {
		return false
	}
	if path == "/api/departamentos" || strings.HasPrefix(path, "/api/departamentos/") {
		return false
	}
	return true
}

func obtenerBearerToken(r *http.Request) string {
	auth := r.Header.Get("Authorization")
	if auth == "" {
		return ""
	}
	const prefix = "Bearer "
	if !strings.HasPrefix(auth, prefix) {
		return ""
	}
	return strings.TrimSpace(auth[len(prefix):])
}

type claimsAccessToken struct {
	UsuarioID string `json:"uid"`
	Rol       string `json:"rol"`
	jwt.RegisteredClaims
}

func validarAccessToken(tokenStr, secret string) (usuarioID string, rol string, err error) {
	token, parseErr := jwt.ParseWithClaims(tokenStr, &claimsAccessToken{}, func(t *jwt.Token) (interface{}, error) {
		return []byte(secret), nil
	})
	if parseErr != nil {
		return "", "", errores.ErrCredencialesInvalidas
	}
	claims, ok := token.Claims.(*claimsAccessToken)
	if !ok || !token.Valid {
		return "", "", errores.ErrCredencialesInvalidas
	}
	if claims.UsuarioID == "" {
		return "", "", errores.ErrCredencialesInvalidas
	}
	return claims.UsuarioID, claims.Rol, nil
}

// CORS aplica headers CORS usando el origen de config (6.1.5, Fase 7).
// origin debe venir de config.CORSOrigin (ej. "http://localhost:3000" o "*").
// allowCredentials: si true, añade Access-Control-Allow-Credentials. Requiere origen específico (no "*").
func CORS(origin string, allowCredentials bool, next http.Handler) http.Handler {
	if origin == "" {
		origin = "*"
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		allowOrigin := origin
		if allowCredentials && origin != "*" {
			requestOrigin := r.Header.Get("Origin")
			if requestOrigin == origin {
				allowOrigin = requestOrigin
			}
			w.Header().Set("Access-Control-Allow-Credentials", "true")
		}
		w.Header().Set("Access-Control-Allow-Origin", allowOrigin)
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		w.Header().Set("Access-Control-Max-Age", "86400")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}
