//go:build integration

package handler

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"mime/multipart"
	"net"
	"net/http"
	"os"
	"testing"
	"time"

	"sistema-tickets/backend/internal/contrasena"
	"sistema-tickets/backend/internal/config"
	"sistema-tickets/backend/internal/database"
	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/repository"
	"sistema-tickets/backend/internal/ratelimit"
	"sistema-tickets/backend/internal/service"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Paso 5 Fase 2: login y subida de adjunto ~máximo contra un http.Server real con los mismos timeouts que producción.
// Requiere TEST_DATABASE_URL y esquema migrado.
func TestFase2_LoginYAdjuntoGrande_HTTPTimeouts(t *testing.T) {
	if testing.Short() {
		t.Skip("omitido con -short (subida ~10 MiB)")
	}
	connStr := os.Getenv("TEST_DATABASE_URL")
	if connStr == "" {
		t.Skip("TEST_DATABASE_URL no definida")
	}
	ctx := context.Background()
	pool, err := database.NewPool(ctx, connStr)
	if err != nil {
		t.Fatalf("pool: %v", err)
	}
	t.Cleanup(func() { pool.Close() })
	const (
		secretTest   = "fase2-timeout-test-secret-jwt-no-prod"
		emailTest    = "fase2-timeout@test.local"
		passwordTest = "TestFase2Segura1"
	)
	deptID := insertarDepartamentoFase2(t, pool, "DeptFase2Timeout", false)
	hash := hashPasswordFase2(t, passwordTest)
	userID := insertarUsuarioFase2(t, pool, "Usuario Fase2", emailTest, deptID, domain.RolSolicitante, true, hash)
	ticketID := insertarTicketFase2(t, pool, userID, deptID, domain.EstadoPendiente)
	uploadDir := t.TempDir()
	cfg := config.Config{
		Port:                  0,
		DatabaseURL:           connStr,
		JWTSecret:             secretTest,
		JWTAccessDuration:     time.Hour,
		JWTRefreshDuration:    24 * time.Hour,
		CORSOrigin:            "*",
		CORSAllowCredentials:  false,
		UploadDir:             uploadDir,
		BcryptCost:            10,
		AuthDevPlaceholder:    false,
		HTTPReadHeaderTimeout: 10 * time.Second,
		HTTPReadTimeout:       5 * time.Minute,
		HTTPWriteTimeout:      5 * time.Minute,
		HTTPIdleTimeout:       2 * time.Minute,
	}
	repos := repository.NewRepositories(pool)
	svc := service.NewServices(repos, cfg)
	h := NewHandler(svc, pool, false)
	router := NewRouter(h, cfg.JWTSecret, cfg.CORSOrigin, cfg.CORSAllowCredentials, ratelimit.NoopLimiter{})
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("listen: %v", err)
	}
	srv := &http.Server{
		Handler:           router,
		ReadHeaderTimeout: cfg.HTTPReadHeaderTimeout,
		ReadTimeout:       cfg.HTTPReadTimeout,
		WriteTimeout:      cfg.HTTPWriteTimeout,
		IdleTimeout:       cfg.HTTPIdleTimeout,
	}
	go func() {
		if serveErr := srv.Serve(ln); serveErr != nil && serveErr != http.ErrServerClosed {
			t.Logf("Serve: %v", serveErr)
		}
	}()
	t.Cleanup(func() {
		shCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(shCtx)
	})
	baseURL := "http://" + ln.Addr().String()
	token := loginFase2(t, baseURL, emailTest, passwordTest)
	tamanoPDF := domain.AdjuntoLimiteDocumentoBytes - 2048
	if tamanoPDF < 1024 {
		t.Fatalf("tamaño de prueba inválido: %d", tamanoPDF)
	}
	cuerpoPDF := construirCuerpoPDFFase2(tamanoPDF)
	subirAdjuntoTicketFase2(t, baseURL, token, ticketID, "informe-cerca-limite.pdf", cuerpoPDF)
}

func insertarDepartamentoFase2(t *testing.T, pool *pgxpool.Pool, nombre string, esImagen bool) string {
	t.Helper()
	ctx := context.Background()
	var id string
	err := pool.QueryRow(ctx,
		`INSERT INTO departamentos (nombre, es_imagen) VALUES ($1, $2) RETURNING id`,
		nombre, esImagen,
	).Scan(&id)
	if err != nil {
		t.Fatalf("departamento: %v", err)
	}
	return id
}

func hashPasswordFase2(t *testing.T, plain string) string {
	t.Helper()
	h, err := contrasena.HashearBcrypt(plain, 10)
	if err != nil {
		t.Fatalf("bcrypt: %v", err)
	}
	return h
}

func insertarUsuarioFase2(t *testing.T, pool *pgxpool.Pool, nombre, email, departamentoID string, rol domain.RolUsuario, activo bool, passwordHash string) string {
	t.Helper()
	ctx := context.Background()
	var id string
	err := pool.QueryRow(ctx,
		`INSERT INTO usuarios (nombre, email, departamento_id, rol, activo, password_hash) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
		nombre, email, departamentoID, string(rol), activo, passwordHash,
	).Scan(&id)
	if err != nil {
		t.Fatalf("usuario: %v", err)
	}
	return id
}

func insertarTicketFase2(t *testing.T, pool *pgxpool.Pool, creadorID, deptSolicitanteID string, estado domain.EstadoTicket) string {
	t.Helper()
	ctx := context.Background()
	var id string
	err := pool.QueryRow(ctx,
		`INSERT INTO tickets (tipo_solicitud, descripcion, usuario_creador_id, departamento_solicitante_id, responsable_id, estado)
		 VALUES ($1, $2, $3, $4, NULL, $5) RETURNING id`,
		domain.TipoSolicitudVerificacionEstudio, "ticket fase2 timeouts", creadorID, deptSolicitanteID, estado,
	).Scan(&id)
	if err != nil {
		t.Fatalf("ticket: %v", err)
	}
	return id
}

func construirCuerpoPDFFase2(total int64) []byte {
	prefix := []byte("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
	if int64(len(prefix)) >= total {
		out := make([]byte, total)
		copy(out, prefix)
		return out
	}
	out := make([]byte, total)
	copy(out, prefix)
	return out
}

func loginFase2(t *testing.T, baseURL, email, password string) string {
	t.Helper()
	body := map[string]string{"email": email, "contraseña": password}
	raw, err := json.Marshal(body)
	if err != nil {
		t.Fatalf("json login: %v", err)
	}
	req, err := http.NewRequest(http.MethodPost, baseURL+"/api/auth/login", bytes.NewReader(raw))
	if err != nil {
		t.Fatalf("request login: %v", err)
	}
	req.Header.Set("Content-Type", "application/json")
	cli := &http.Client{Timeout: 30 * time.Second}
	res, err := cli.Do(req)
	if err != nil {
		t.Fatalf("login Do: %v", err)
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(res.Body)
	if res.StatusCode != http.StatusOK {
		t.Fatalf("login status %d: %s", res.StatusCode, string(b))
	}
	var out struct {
		AccessToken string `json:"accessToken"`
	}
	if err := json.Unmarshal(b, &out); err != nil {
		t.Fatalf("json respuesta login: %v", err)
	}
	if out.AccessToken == "" {
		t.Fatal("accessToken vacío")
	}
	return out.AccessToken
}

func subirAdjuntoTicketFase2(t *testing.T, baseURL, token, ticketID, nombre string, contenido []byte) {
	t.Helper()
	var buf bytes.Buffer
	mp := multipart.NewWriter(&buf)
	part, err := mp.CreateFormFile("archivo", nombre)
	if err != nil {
		t.Fatalf("CreateFormFile: %v", err)
	}
	if _, err := part.Write(contenido); err != nil {
		t.Fatalf("write part: %v", err)
	}
	if err := mp.Close(); err != nil {
		t.Fatalf("multipart close: %v", err)
	}
	url := baseURL + "/api/tickets/" + ticketID + "/adjuntos"
	req, err := http.NewRequest(http.MethodPost, url, &buf)
	if err != nil {
		t.Fatalf("request adjunto: %v", err)
	}
	req.Header.Set("Content-Type", mp.FormDataContentType())
	req.Header.Set("Authorization", "Bearer "+token)
	cli := &http.Client{Timeout: 6 * time.Minute}
	res, err := cli.Do(req)
	if err != nil {
		t.Fatalf("adjunto Do: %v", err)
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(res.Body)
	if res.StatusCode != http.StatusCreated {
		t.Fatalf("adjunto status %d: %s", res.StatusCode, string(b))
	}
}
