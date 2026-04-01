package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)

// Costes bcrypt recomendados (OWASP: mínimo 10; 12 en entornos con margen de CPU).
const (
	bcryptCostPredeterminado   = 10
	bcryptCostMinimoSoportado = 10
	bcryptCostMaximoSoportado = 31
)

// Predeterminados de http.Server (Fase 2). Criterio: docs/fase2-limites-producto-timeouts.md.
const (
	httpReadHeaderTimeoutPredeterminado = 10 * time.Second
	httpReadTimeoutPredeterminado       = 5 * time.Minute
	httpWriteTimeoutPredeterminado      = 5 * time.Minute
	httpIdleTimeoutPredeterminado       = 2 * time.Minute
)

// Política de rate limit en login (Fase 4, paso 1). docs/fase4-login-rate-limit.md
const (
	loginRateLimitMaxPredeterminado    = 10
	loginRateLimitWindowPredeterminado = 15 * time.Minute
)

// Config contiene la configuración de la API cargada desde variables de entorno.
type Config struct {
	Port                int
	DatabaseURL         string
	JWTSecret          string
	JWTAccessDuration  time.Duration
	JWTRefreshDuration time.Duration
	CORSOrigin            string
	CORSAllowCredentials bool
	UploadDir            string
	// BcryptCost es el coste de bcrypt al generar nuevos hashes (login compara con cualquier coste del hash almacenado).
	BcryptCost int
	// AuthDevPlaceholder: si es true, login sin verificar bcrypt (solo desarrollo).
	AuthDevPlaceholder bool
	// Timeouts del http.Server; se rellenan en Load() (env opcional o predeterminados).
	HTTPReadHeaderTimeout time.Duration
	HTTPReadTimeout       time.Duration
	HTTPWriteTimeout      time.Duration
	HTTPIdleTimeout       time.Duration
	// LogDebug: si es true, cmd/api registra diagnóstico de arranque (sin secretos) en main.go.
	LogDebug bool
	// TrustedProxyHeaders: si es true, netip.ClientIP usa cabeceras de proxy (solo si el edge es de confianza).
	TrustedProxyHeaders bool
	// LoginRateLimitMax: intentos de POST /api/auth/login permitidos por IP en LoginRateLimitWindow; 0 = sin limitar en app.
	LoginRateLimitMax int
	// LoginRateLimitWindow: ventana deslizante (implementación Fase 4); ignorada si LoginRateLimitMax es 0.
	LoginRateLimitWindow time.Duration
}

// Load lee las variables de entorno, valida las obligatorias y devuelve Config.
// Si falta alguna variable requerida o el valor es inválido, devuelve un error descriptivo.
func Load() (Config, error) {
	cfg := Config{}
	var missing []string
	if v := os.Getenv(EnvPort); v == "" {
		missing = append(missing, EnvPort)
	} else {
		port, err := strconv.Atoi(v)
		if err != nil || port <= 0 {
			return cfg, fmt.Errorf("%s debe ser un número positivo: %q", EnvPort, v)
		}
		cfg.Port = port
	}
	if v := os.Getenv(EnvDatabaseURL); v == "" {
		missing = append(missing, EnvDatabaseURL)
	} else {
		cfg.DatabaseURL = v
	}
	if v := os.Getenv(EnvJWTSecret); v == "" {
		missing = append(missing, EnvJWTSecret)
	} else {
		cfg.JWTSecret = v
	}
	if v := os.Getenv(EnvJWTAccessDuration); v == "" {
		missing = append(missing, EnvJWTAccessDuration)
	} else {
		d, err := time.ParseDuration(v)
		if err != nil {
			return cfg, fmt.Errorf("%s: duración inválida %q (ej. 15m, 1h): %w", EnvJWTAccessDuration, v, err)
		}
		cfg.JWTAccessDuration = d
	}
	if v := os.Getenv(EnvJWTRefreshDuration); v == "" {
		missing = append(missing, EnvJWTRefreshDuration)
	} else {
		d, err := time.ParseDuration(v)
		if err != nil {
			return cfg, fmt.Errorf("%s: duración inválida %q (ej. 168h): %w", EnvJWTRefreshDuration, v, err)
		}
		cfg.JWTRefreshDuration = d
	}
	if v := strings.TrimSpace(os.Getenv(EnvCORSOrigin)); v != "" {
		cfg.CORSOrigin = v
	} else {
		cfg.CORSOrigin = "*"
	}
	cfg.CORSAllowCredentials = os.Getenv(EnvCORSAllowCredentials) == "true"
	if cfg.CORSAllowCredentials && cfg.CORSOrigin == "*" {
		return cfg, fmt.Errorf("%s=true no es compatible con %s=*; defina un origen explícito (ej. https://app.ejemplo.com)", EnvCORSAllowCredentials, EnvCORSOrigin)
	}
	if v := os.Getenv(EnvUploadDir); v != "" {
		cfg.UploadDir = v
	} else {
		cfg.UploadDir = "./data/adjuntos"
	}
	if v := os.Getenv(EnvBcryptCost); v == "" {
		cfg.BcryptCost = bcryptCostPredeterminado
	} else {
		c, err := strconv.Atoi(v)
		if err != nil {
			return cfg, fmt.Errorf("%s debe ser un entero: %q", EnvBcryptCost, v)
		}
		if c < bcryptCostMinimoSoportado || c > bcryptCostMaximoSoportado {
			return cfg, fmt.Errorf("%s debe estar entre %d y %d (recomendado 10–12): %d", EnvBcryptCost, bcryptCostMinimoSoportado, bcryptCostMaximoSoportado, c)
		}
		cfg.BcryptCost = c
	}
	cfg.AuthDevPlaceholder = os.Getenv(EnvAuthDevPlaceholder) == "true"
	dHdr, err := parseDuracionHTTPopcional(os.Getenv(EnvHTTPReadHeaderTimeout), EnvHTTPReadHeaderTimeout, httpReadHeaderTimeoutPredeterminado)
	if err != nil {
		return cfg, err
	}
	cfg.HTTPReadHeaderTimeout = dHdr
	dRead, err := parseDuracionHTTPopcional(os.Getenv(EnvHTTPReadTimeout), EnvHTTPReadTimeout, httpReadTimeoutPredeterminado)
	if err != nil {
		return cfg, err
	}
	cfg.HTTPReadTimeout = dRead
	dWrite, err := parseDuracionHTTPopcional(os.Getenv(EnvHTTPWriteTimeout), EnvHTTPWriteTimeout, httpWriteTimeoutPredeterminado)
	if err != nil {
		return cfg, err
	}
	cfg.HTTPWriteTimeout = dWrite
	dIdle, err := parseDuracionHTTPopcional(os.Getenv(EnvHTTPIdleTimeout), EnvHTTPIdleTimeout, httpIdleTimeoutPredeterminado)
	if err != nil {
		return cfg, err
	}
	cfg.HTTPIdleTimeout = dIdle
	cfg.LogDebug = os.Getenv(EnvLogDebug) == "true"
	cfg.TrustedProxyHeaders = os.Getenv(EnvTrustProxyHeaders) == "true"
	if len(missing) > 0 {
		return cfg, fmt.Errorf("faltan variables de entorno obligatorias: %v", missing)
	}
	if err := parseLoginRateLimitPolicy(&cfg); err != nil {
		return cfg, err
	}
	return cfg, nil
}

// parseDuracionHTTPopcional interpreta una duración Go (time.ParseDuration). Si raw está vacío, usa predeterminado.
// Rechaza duraciones <= 0 para evitar desactivar timeouts de forma accidental.
func parseDuracionHTTPopcional(raw, nombreEnv string, predeterminado time.Duration) (time.Duration, error) {
	if raw == "" {
		return predeterminado, nil
	}
	d, err := time.ParseDuration(raw)
	if err != nil {
		return 0, fmt.Errorf("%s: duración inválida %q (ej. 10s, 5m, 2m): %w", nombreEnv, raw, err)
	}
	if d <= 0 {
		return 0, fmt.Errorf("%s debe ser positiva: %q", nombreEnv, raw)
	}
	return d, nil
}

// parseLoginRateLimitPolicy rellena LoginRateLimitMax y LoginRateLimitWindow según env. Ver docs/fase4-login-rate-limit.md.
func parseLoginRateLimitPolicy(cfg *Config) error {
	rawMax := strings.TrimSpace(os.Getenv(EnvLoginRateLimitMax))
	if rawMax == "" {
		cfg.LoginRateLimitMax = loginRateLimitMaxPredeterminado
	} else {
		n, err := strconv.Atoi(rawMax)
		if err != nil {
			return fmt.Errorf("%s debe ser un entero >= 0: %q", EnvLoginRateLimitMax, rawMax)
		}
		if n < 0 {
			return fmt.Errorf("%s no puede ser negativo: %d", EnvLoginRateLimitMax, n)
		}
		cfg.LoginRateLimitMax = n
	}
	if cfg.LoginRateLimitMax == 0 {
		cfg.LoginRateLimitWindow = 0
		return nil
	}
	rawWin := strings.TrimSpace(os.Getenv(EnvLoginRateLimitWindow))
	if rawWin == "" {
		cfg.LoginRateLimitWindow = loginRateLimitWindowPredeterminado
		return nil
	}
	d, err := time.ParseDuration(rawWin)
	if err != nil {
		return fmt.Errorf("%s: duración inválida %q (ej. 15m, 1h): %w", EnvLoginRateLimitWindow, rawWin, err)
	}
	if d <= 0 {
		return fmt.Errorf("%s debe ser positiva cuando %s > 0: %q", EnvLoginRateLimitWindow, EnvLoginRateLimitMax, rawWin)
	}
	cfg.LoginRateLimitWindow = d
	return nil
}
