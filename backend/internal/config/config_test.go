package config

import (
	"testing"
)

// entornoLoadMinimo fija las variables obligatorias para que Load() pueda completarse salvo las que el test altera.
func entornoLoadMinimo(t *testing.T) {
	t.Helper()
	t.Setenv(EnvPort, "8080")
	t.Setenv(EnvDatabaseURL, "postgres://u:p@localhost:5432/db?sslmode=disable")
	t.Setenv(EnvJWTSecret, "01234567890123456789012345678901")
	t.Setenv(EnvJWTAccessDuration, "15m")
	t.Setenv(EnvJWTRefreshDuration, "168h")
}

func TestLoad_CORSAllowCredentialsRechazaOrigenComodin(t *testing.T) {
	entornoLoadMinimo(t)
	t.Setenv(EnvCORSOrigin, "*")
	t.Setenv(EnvCORSAllowCredentials, "true")
	_, err := Load()
	if err == nil {
		t.Fatal("se esperaba error cuando CORS_ALLOW_CREDENTIALS=true y CORS_ORIGIN=*")
	}
}

func TestLoad_CORSAllowCredentialsConOrigenExplicito(t *testing.T) {
	entornoLoadMinimo(t)
	t.Setenv(EnvCORSOrigin, "https://app.ejemplo.com")
	t.Setenv(EnvCORSAllowCredentials, "true")
	_, err := Load()
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
}

func TestLoad_CORSOrigenComodinSinCredenciales(t *testing.T) {
	entornoLoadMinimo(t)
	t.Setenv(EnvCORSOrigin, "*")
	t.Setenv(EnvCORSAllowCredentials, "")
	_, err := Load()
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
}

func TestLoad_LoginRateLimitPredeterminados(t *testing.T) {
	entornoLoadMinimo(t)
	t.Setenv(EnvLoginRateLimitMax, "")
	t.Setenv(EnvLoginRateLimitWindow, "")
	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if cfg.LoginRateLimitMax != loginRateLimitMaxPredeterminado {
		t.Fatalf("LoginRateLimitMax = %d, want %d", cfg.LoginRateLimitMax, loginRateLimitMaxPredeterminado)
	}
	if cfg.LoginRateLimitWindow != loginRateLimitWindowPredeterminado {
		t.Fatalf("LoginRateLimitWindow = %v, want %v", cfg.LoginRateLimitWindow, loginRateLimitWindowPredeterminado)
	}
}

func TestLoad_LoginRateLimitDesactivadoConCero(t *testing.T) {
	entornoLoadMinimo(t)
	t.Setenv(EnvLoginRateLimitMax, "0")
	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if cfg.LoginRateLimitMax != 0 || cfg.LoginRateLimitWindow != 0 {
		t.Fatalf("esperado max=0 y window=0, got max=%d window=%v", cfg.LoginRateLimitMax, cfg.LoginRateLimitWindow)
	}
}

func TestLoad_LoginRateLimitMaxNegativo(t *testing.T) {
	entornoLoadMinimo(t)
	t.Setenv(EnvLoginRateLimitMax, "-1")
	_, err := Load()
	if err == nil {
		t.Fatal("se esperaba error con LOGIN_RATE_LIMIT_MAX negativo")
	}
}

func TestLoad_LoginRateLimitVentanaInvalida(t *testing.T) {
	entornoLoadMinimo(t)
	t.Setenv(EnvLoginRateLimitMax, "5")
	t.Setenv(EnvLoginRateLimitWindow, "0s")
	_, err := Load()
	if err == nil {
		t.Fatal("se esperaba error con ventana no positiva")
	}
}
