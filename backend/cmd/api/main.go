// Package main punto de entrada de la API del sistema de tickets.
package main

import (
	"context"
	"log"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"sistema-tickets/backend/internal/config"
	"sistema-tickets/backend/internal/database"
	"sistema-tickets/backend/internal/handler"
	"sistema-tickets/backend/internal/ratelimit"
	"sistema-tickets/backend/internal/repository"
	"sistema-tickets/backend/internal/service"
)

// Timeouts del http.Server: config.Load() (predeterminados alineados con docs/fase2-limites-producto-timeouts.md).
// Afinación sin recompilar: HTTP_READ_HEADER_TIMEOUT, HTTP_READ_TIMEOUT, HTTP_WRITE_TIMEOUT, HTTP_IDLE_TIMEOUT.

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("configuración: %v", err)
	}
	if len(cfg.JWTSecret) < config.JWTSecretLongitudMinimaRecomendadaBytes {
		log.Printf("advertencia: JWT_SECRET tiene %d bytes (mínimo recomendado %d); en producción use un secreto aleatorio largo (no se muestra el valor)",
			len(cfg.JWTSecret), config.JWTSecretLongitudMinimaRecomendadaBytes)
	}
	if err := run(cfg); err != nil && err != http.ErrServerClosed {
		log.Fatalf("servidor: %v", err)
	}
}

// run recibe la configuración y arranca el servidor HTTP y la conexión a BD.
// Toda la creación del servidor y del pool usa cfg. El pool existe durante toda la vida del proceso.
func run(cfg config.Config) error {
	ctx := context.Background()
	pool, err := database.NewPool(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	log.Printf("base de datos conectada")
	if cfg.LogDebug {
		registrarDiagnosticoArranque(cfg)
	}
	repos := repository.NewRepositories(pool)
	svc := service.NewServices(repos, cfg)
	h := handler.NewHandler(svc, pool, cfg.TrustedProxyHeaders)
	var loginLim ratelimit.Limiter = ratelimit.NoopLimiter{}
	if cfg.LoginRateLimitMax > 0 {
		loginLim = ratelimit.NewSlidingWindowLogin(cfg.LoginRateLimitMax, cfg.LoginRateLimitWindow)
	}
	router := handler.NewRouter(h, cfg.JWTSecret, cfg.CORSOrigin, cfg.CORSAllowCredentials, loginLim)
	srv := &http.Server{
		Addr:              ":" + strconv.Itoa(cfg.Port),
		Handler:           router,
		ReadHeaderTimeout: cfg.HTTPReadHeaderTimeout,
		ReadTimeout:       cfg.HTTPReadTimeout,
		WriteTimeout:      cfg.HTTPWriteTimeout,
		IdleTimeout:       cfg.HTTPIdleTimeout,
	}
	log.Printf("servidor HTTP escuchando en puerto %d", cfg.Port)
	errc := make(chan error, 1)
	go func() {
		errc <- srv.ListenAndServe()
	}()
	sigc := make(chan os.Signal, 1)
	signal.Notify(sigc, os.Interrupt, syscall.SIGTERM)
	select {
	case sig := <-sigc:
		log.Printf("señal recibida: %v; cerrando servidor y pool...", sig)
	case err := <-errc:
		pool.Close()
		return err
	}
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("shutdown: %v", err)
		pool.Close()
		return err
	}
	pool.Close()
	if err := <-errc; err != nil && err != http.ErrServerClosed {
		return err
	}
	log.Printf("servidor cerrado correctamente")
	return nil
}

// registrarDiagnosticoArranque escribe en log valores útiles para comprobar el arranque (LOG_DEBUG=true).
// No incluye JWT_SECRET ni credenciales de DATABASE_URL.
func registrarDiagnosticoArranque(cfg config.Config) {
	log.Printf("[debug arranque] PORT=%d", cfg.Port)
	log.Printf("[debug arranque] DATABASE_URL resumida=%s", resumirDatabaseURLSinSecretos(cfg.DatabaseURL))
	log.Printf("[debug arranque] JWT_ACCESS_DURATION=%s JWT_REFRESH_DURATION=%s JWT_SECRET longitud=%d", cfg.JWTAccessDuration, cfg.JWTRefreshDuration, len(cfg.JWTSecret))
	log.Printf("[debug arranque] CORS_ORIGIN=%q CORS_ALLOW_CREDENTIALS=%v", cfg.CORSOrigin, cfg.CORSAllowCredentials)
	log.Printf("[debug arranque] UPLOAD_DIR=%q BCRYPT_COST=%d AUTH_DEV_PLACEHOLDER=%v", cfg.UploadDir, cfg.BcryptCost, cfg.AuthDevPlaceholder)
	if cfg.AuthDevPlaceholder {
		log.Printf("[debug arranque] ADVERTENCIA: AUTH_DEV_PLACEHOLDER activo; no usar en producción")
	}
	log.Printf("[debug arranque] HTTP ReadHeader=%s Read=%s Write=%s Idle=%s", cfg.HTTPReadHeaderTimeout, cfg.HTTPReadTimeout, cfg.HTTPWriteTimeout, cfg.HTTPIdleTimeout)
	log.Printf("[debug arranque] TRUST_PROXY_HEADERS=%v LOGIN_RATE_LIMIT_MAX=%d LOGIN_RATE_LIMIT_WINDOW=%s", cfg.TrustedProxyHeaders, cfg.LoginRateLimitMax, cfg.LoginRateLimitWindow)
}

func resumirDatabaseURLSinSecretos(raw string) string {
	u, err := url.Parse(raw)
	if err != nil || u.Host == "" {
		return "(no interpretable)"
	}
	host := u.Hostname()
	port := u.Port()
	hostPort := host
	if port != "" {
		hostPort = host + ":" + port
	}
	db := u.Path
	if db == "" {
		db = "/"
	}
	user := u.User.Username()
	if user != "" {
		return u.Scheme + "://" + user + ":***@" + hostPort + db
	}
	return u.Scheme + "://" + hostPort + db
}

// Handler y Services se construyen en run() y se pasan al servidor HTTP (5.11.4).
