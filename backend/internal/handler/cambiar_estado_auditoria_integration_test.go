//go:build integration

package handler

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"sistema-tickets/backend/internal/config"
	"sistema-tickets/backend/internal/contrasena"
	"sistema-tickets/backend/internal/database"
	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/repository"
	"sistema-tickets/backend/internal/ratelimit"
	"sistema-tickets/backend/internal/service"

	"github.com/golang-jwt/jwt/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

func setupHandlerIntegrationDB(t *testing.T) *pgxpool.Pool {
	t.Helper()
	connStr := os.Getenv("TEST_DATABASE_URL")
	if connStr == "" {
		t.Skip("TEST_DATABASE_URL no definida")
		return nil
	}
	ctx := context.Background()
	pool, err := database.NewPool(ctx, connStr)
	if err != nil {
		t.Fatalf("pool: %v", err)
	}
	t.Cleanup(func() { pool.Close() })
	return pool
}

func insertarDeptoUsuarioTicketPendiente(
	t *testing.T,
	pool *pgxpool.Pool,
) (creadorID, intrusoID, ticketID string) {
	t.Helper()
	ctx := context.Background()
	var deptA, deptB string
	err := pool.QueryRow(ctx, `INSERT INTO departamentos (nombre, es_imagen) VALUES ('DeptA', false) RETURNING id`).Scan(&deptA)
	if err != nil {
		t.Fatalf("dept A: %v", err)
	}
	err = pool.QueryRow(ctx, `INSERT INTO departamentos (nombre, es_imagen) VALUES ('DeptB', false) RETURNING id`).Scan(&deptB)
	if err != nil {
		t.Fatalf("dept B: %v", err)
	}
	hashCreador, err := contrasena.HashearBcrypt("TestPass1a", 10)
	if err != nil {
		t.Fatalf("hash creador: %v", err)
	}
	hashIntruso, err := contrasena.HashearBcrypt("TestPass1a", 10)
	if err != nil {
		t.Fatalf("hash intruso: %v", err)
	}
	err = pool.QueryRow(ctx,
		`INSERT INTO usuarios (nombre, email, departamento_id, rol, activo, password_hash) VALUES ('Creador', 'creador@test', $1, $2, true, $3) RETURNING id`,
		deptA, domain.RolSolicitante, hashCreador,
	).Scan(&creadorID)
	if err != nil {
		t.Fatalf("creador: %v", err)
	}
	err = pool.QueryRow(ctx,
		`INSERT INTO usuarios (nombre, email, departamento_id, rol, activo, password_hash) VALUES ('Intruso', 'intruso@test', $1, $2, true, $3) RETURNING id`,
		deptB, domain.RolSolicitante, hashIntruso,
	).Scan(&intrusoID)
	if err != nil {
		t.Fatalf("intruso: %v", err)
	}
	err = pool.QueryRow(ctx,
		`INSERT INTO tickets (tipo_solicitud, descripcion, usuario_creador_id, departamento_solicitante_id, responsable_id, estado)
		 VALUES ($1, 'x', $2, $3, NULL, $4) RETURNING id`,
		domain.TipoSolicitudVerificacionEstudio, creadorID, deptA, domain.EstadoPendiente,
	).Scan(&ticketID)
	if err != nil {
		t.Fatalf("ticket: %v", err)
	}
	return creadorID, intrusoID, ticketID
}

func firmarAccessTokenIntegracion(t *testing.T, usuarioID string, rol domain.RolUsuario, secret string) string {
	t.Helper()
	claims := claimsAccessToken{
		UsuarioID: usuarioID,
		Rol:       string(rol),
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	s, err := token.SignedString([]byte(secret))
	if err != nil {
		t.Fatalf("firmar JWT: %v", err)
	}
	return s
}

func contarAuditoriaCambiarEstadoTicket(ctx context.Context, pool *pgxpool.Pool, ticketID string) int64 {
	var n int64
	_ = pool.QueryRow(ctx,
		`SELECT COUNT(*) FROM auditoria WHERE tipo_accion = $1 AND entidad = 'ticket' AND entidad_id = $2`,
		domain.TipoAccionCambiarEstado, ticketID,
	).Scan(&n)
	return n
}

// Verifica Fase 13: no hay fila de auditoría si el PATCH falla; sí hay tras cambio válido.
func TestCambiarEstado_Auditoria_Integracion(t *testing.T) {
	pool := setupHandlerIntegrationDB(t)
	ctx := context.Background()
	creadorID, intrusoID, ticketID := insertarDeptoUsuarioTicketPendiente(t, pool)

	const secret = "test-secret-cambiar-estado-auditoria"
	cfg := config.Config{
		JWTSecret:          secret,
		JWTAccessDuration:  time.Hour,
		JWTRefreshDuration: 24 * time.Hour,
		UploadDir:          t.TempDir(),
	}
	repos := repository.NewRepositories(pool)
	svc := service.NewServices(repos, cfg)
	h := NewHandler(svc, pool, false)
	router := NewRouter(h, secret, "*", false, ratelimit.NoopLimiter{})

	patchEstado := func(token string, body string) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(http.MethodPatch, "/api/tickets/"+ticketID+"/estado", strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Authorization", "Bearer "+token)
		w := httptest.NewRecorder()
		router.ServeHTTP(w, req)
		return w
	}

	t.Run("transicion_invalida_sin_fila_auditoria", func(t *testing.T) {
		token := firmarAccessTokenIntegracion(t, creadorID, domain.RolSolicitante, secret)
		antes := contarAuditoriaCambiarEstadoTicket(ctx, pool, ticketID)
		w := patchEstado(token, `{"estado":"pendiente"}`)
		if w.Code != http.StatusBadRequest {
			t.Fatalf("esperado 400, obtuvo %d: %s", w.Code, w.Body.String())
		}
		despues := contarAuditoriaCambiarEstadoTicket(ctx, pool, ticketID)
		if despues != antes {
			t.Fatalf("auditoría no debe registrarse si falla validación: antes=%d después=%d", antes, despues)
		}
	})

	t.Run("no_autorizado_sin_fila_auditoria", func(t *testing.T) {
		token := firmarAccessTokenIntegracion(t, intrusoID, domain.RolSolicitante, secret)
		antes := contarAuditoriaCambiarEstadoTicket(ctx, pool, ticketID)
		w := patchEstado(token, `{"estado":"en_proceso"}`)
		if w.Code != http.StatusForbidden {
			t.Fatalf("esperado 403, obtuvo %d: %s", w.Code, w.Body.String())
		}
		despues := contarAuditoriaCambiarEstadoTicket(ctx, pool, ticketID)
		if despues != antes {
			t.Fatalf("auditoría no debe registrarse con 403: antes=%d después=%d", antes, despues)
		}
	})

	t.Run("cambio_valido_inserta_auditoria", func(t *testing.T) {
		token := firmarAccessTokenIntegracion(t, creadorID, domain.RolSolicitante, secret)
		antes := contarAuditoriaCambiarEstadoTicket(ctx, pool, ticketID)
		w := patchEstado(token, `{"estado":"en_proceso"}`)
		if w.Code != http.StatusOK {
			t.Fatalf("esperado 200, obtuvo %d: %s", w.Code, w.Body.String())
		}
		despues := contarAuditoriaCambiarEstadoTicket(ctx, pool, ticketID)
		if despues != antes+1 {
			t.Fatalf("esperaba una fila nueva de auditoría: antes=%d después=%d", antes, despues)
		}
	})
}
