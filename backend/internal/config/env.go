// Package config centraliza la configuración de la API (variables de entorno).
package config

// Nombres de las variables de entorno usadas por la aplicación.
// Documentación:
//
//   - PORT: puerto HTTP del servidor (ej. "8080").
//   - DATABASE_URL: cadena de conexión a PostgreSQL (ej. "postgres://user:pass@localhost:5432/sistema_tickets?sslmode=disable").
//   - JWT_SECRET: secreto para firmar y validar los JWT (string largo y aleatorio).
//   - JWT_ACCESS_DURATION: duración del access token (ej. "15m", "1h").
//   - JWT_REFRESH_DURATION: duración del refresh token (ej. "168h" = 7 días).
//   - CORS_ORIGIN: origen permitido para CORS (ej. "http://localhost:3000" o "*" en desarrollo sin credenciales).
//   - CORS_ALLOW_CREDENTIALS: si es "true", permite credenciales CORS; entonces CORS_ORIGIN no puede ser "*" (Load() falla; Fase 3).
//   - BCRYPT_COST: coste de trabajo bcrypt al hashear contraseñas (entero). Opcional; por defecto 10. Recomendado entre 10 y 12.
//   - AUTH_DEV_PLACEHOLDER: si es "true", el login usa ContraseñaPlaceholder (cualquier contraseña no vacía). Solo desarrollo; no usar en producción.
//   - HTTP_READ_HEADER_TIMEOUT: duración para ReadHeaderTimeout del http.Server (ej. "10s"). Opcional; ver docs/despliegue.md y docs/fase2-limites-producto-timeouts.md.
//   - HTTP_READ_TIMEOUT: duración para ReadTimeout (body completo, subidas). Opcional.
//   - HTTP_WRITE_TIMEOUT: duración para WriteTimeout (respuesta, descargas). Opcional.
//   - HTTP_IDLE_TIMEOUT: duración para IdleTimeout (keep-alive). Opcional.
//   - LOG_DEBUG: si es "true", main.go registra al arranque valores operativos sin secretos (timeouts, CORS, etc.).
//   - LOGIN_RATE_LIMIT_MAX: máximo de POST /api/auth/login por IP en la ventana (Fase 4). 0 = desactivado. Predeterminado 10.
//   - LOGIN_RATE_LIMIT_WINDOW: ventana de tiempo (ej. 15m). Predeterminado 15m si hay límite activo.
//   - TRUST_PROXY_HEADERS: si es "true", la IP del cliente puede tomarse de X-Real-IP / X-Forwarded-For (solo detrás de proxy de confianza).
const (
	EnvPort                 = "PORT"
	EnvDatabaseURL          = "DATABASE_URL"
	EnvJWTSecret            = "JWT_SECRET"
	EnvJWTAccessDuration    = "JWT_ACCESS_DURATION"
	EnvJWTRefreshDuration   = "JWT_REFRESH_DURATION"
	EnvCORSOrigin           = "CORS_ORIGIN"
	EnvCORSAllowCredentials = "CORS_ALLOW_CREDENTIALS"
	EnvUploadDir            = "UPLOAD_DIR"
	EnvBcryptCost           = "BCRYPT_COST"
	EnvAuthDevPlaceholder        = "AUTH_DEV_PLACEHOLDER"
	EnvHTTPReadHeaderTimeout     = "HTTP_READ_HEADER_TIMEOUT"
	EnvHTTPReadTimeout           = "HTTP_READ_TIMEOUT"
	EnvHTTPWriteTimeout          = "HTTP_WRITE_TIMEOUT"
	EnvHTTPIdleTimeout           = "HTTP_IDLE_TIMEOUT"
	EnvLogDebug                  = "LOG_DEBUG"
	EnvLoginRateLimitMax         = "LOGIN_RATE_LIMIT_MAX"
	EnvLoginRateLimitWindow      = "LOGIN_RATE_LIMIT_WINDOW"
	EnvTrustProxyHeaders         = "TRUST_PROXY_HEADERS"
)
