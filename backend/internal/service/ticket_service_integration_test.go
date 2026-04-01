//go:build integration

package service

import (
	"context"
	"errors"
	"os"
	"testing"

	"sistema-tickets/backend/internal/contrasena"
	"sistema-tickets/backend/internal/database"
	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/repository"

	"github.com/jackc/pgx/v5/pgxpool"
)

// setupTestDB conecta a PostgreSQL usando TEST_DATABASE_URL.
// Si no está definida, el test se omite.
// Requiere BD con esquema aplicado (migrations/001_esquema_inicial.sql).
func setupTestDB(t *testing.T) *pgxpool.Pool {
	t.Helper()
	connStr := os.Getenv("TEST_DATABASE_URL")
	if connStr == "" {
		t.Skip("TEST_DATABASE_URL no definida. Ejemplo: postgres://user:pass@localhost:5432/tickets_test?sslmode=disable")
		return nil
	}
	ctx := context.Background()
	pool, err := database.NewPool(ctx, connStr)
	if err != nil {
		t.Fatalf("crear pool: %v", err)
	}
	t.Cleanup(func() {
		pool.Close()
	})
	return pool
}

func insertarDepartamento(t *testing.T, pool *pgxpool.Pool, nombre string, esImagen bool) string {
	t.Helper()
	ctx := context.Background()
	var id string
	err := pool.QueryRow(ctx,
		`INSERT INTO departamentos (nombre, es_imagen) VALUES ($1, $2) RETURNING id`,
		nombre, esImagen,
	).Scan(&id)
	if err != nil {
		t.Fatalf("insertar departamento: %v", err)
	}
	return id
}

func insertarUsuario(t *testing.T, pool *pgxpool.Pool, nombre, email, departamentoID string, rol domain.RolUsuario, activo bool) string {
	t.Helper()
	return insertarUsuarioConPasswordHash(t, pool, nombre, email, departamentoID, rol, activo, nil)
}

// insertarUsuarioConPasswordHash inserta usuario; si passwordHash no es nil y no vacío, persiste password_hash (bcrypt).
func insertarUsuarioConPasswordHash(t *testing.T, pool *pgxpool.Pool, nombre, email, departamentoID string, rol domain.RolUsuario, activo bool, passwordHash *string) string {
	t.Helper()
	ctx := context.Background()
	var id string
	var err error
	if passwordHash != nil && *passwordHash != "" {
		err = pool.QueryRow(ctx,
			`INSERT INTO usuarios (nombre, email, departamento_id, rol, activo, password_hash) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
			nombre, email, departamentoID, string(rol), activo, *passwordHash,
		).Scan(&id)
	} else {
		err = pool.QueryRow(ctx,
			`INSERT INTO usuarios (nombre, email, departamento_id, rol, activo) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
			nombre, email, departamentoID, string(rol), activo,
		).Scan(&id)
	}
	if err != nil {
		t.Fatalf("insertar usuario: %v", err)
	}
	return id
}

// hashContraseñaTestIntegracion genera un bcrypt para datos de prueba (p. ej. login local).
func hashContraseñaTestIntegracion(t *testing.T, plain string) string {
	t.Helper()
	h, err := contrasena.HashearBcrypt(plain, 10)
	if err != nil {
		t.Fatalf("hash test: %v", err)
	}
	return h
}

func insertarTicket(t *testing.T, pool *pgxpool.Pool, creadorID, deptSolicitanteID string, responsableID *string, estado domain.EstadoTicket) string {
	t.Helper()
	ctx := context.Background()
	var id string
	err := pool.QueryRow(ctx,
		`INSERT INTO tickets (tipo_solicitud, descripcion, usuario_creador_id, departamento_solicitante_id, responsable_id, estado)
		  VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
		domain.TipoSolicitudVerificacionEstudio, "Descripción", creadorID, deptSolicitanteID, responsableID, estado,
	).Scan(&id)
	if err != nil {
		t.Fatalf("insertar ticket: %v", err)
	}
	return id
}

// TestTicketService_Crear_Integracion comprueba el flujo completo: crear ticket → asignación → historial → notificación.
// Casos: sin departamento Imagen, sin usuarios Imagen, un solo usuario.
func TestTicketService_Crear_Integracion(t *testing.T) {
	pool := setupTestDB(t)
	repos := repository.NewRepositories(pool)
	svc := NewTicketService(repos)
	ctx := context.Background()

	t.Run("sin_departamento_imagen_ticket_sin_asignar", func(t *testing.T) {
		deptSolicitante := insertarDepartamento(t, pool, "Radiología", false)
		creadorID := insertarUsuario(t, pool, "Juan", "juan@test.com", deptSolicitante, domain.RolSolicitante, true)

		ticket := &domain.Ticket{
			TipoSolicitud:             domain.TipoSolicitudVerificacionEstudio,
			Descripcion:               "Solicitud de prueba",
			UsuarioCreadorID:          creadorID,
			DepartamentoSolicitanteID: deptSolicitante,
		}
		err := svc.Crear(ctx, ticket)
		if err != nil {
			t.Fatalf("Crear: %v", err)
		}
		if ticket.ID == "" {
			t.Error("se esperaba ticket con ID asignado")
		}
		if ticket.ResponsableID != nil {
			t.Errorf("se esperaba ticket sin asignar, responsable_id = %v", *ticket.ResponsableID)
		}

		var countHistorial, countNotif int
		pool.QueryRow(ctx, `SELECT COUNT(*) FROM historial_reasignaciones WHERE ticket_id = $1`, ticket.ID).Scan(&countHistorial)
		pool.QueryRow(ctx, `SELECT COUNT(*) FROM notificaciones WHERE ticket_id = $1`, ticket.ID).Scan(&countNotif)
		if countHistorial != 0 {
			t.Errorf("se esperaba 0 registros en historial_reasignaciones, obtuvo %d", countHistorial)
		}
		if countNotif != 0 {
			t.Errorf("se esperaba 0 notificaciones, obtuvo %d", countNotif)
		}
	})

	t.Run("sin_usuarios_imagen_ticket_sin_asignar", func(t *testing.T) {
		deptSolicitante := insertarDepartamento(t, pool, "Lab", false)
		deptImagen := insertarDepartamento(t, pool, "Imagen", true)
		creadorID := insertarUsuario(t, pool, "Maria", "maria@test.com", deptSolicitante, domain.RolSolicitante, true)
		_ = insertarUsuario(t, pool, "Admin", "admin@test.com", deptImagen, domain.RolAdministrador, true)

		ticket := &domain.Ticket{
			TipoSolicitud:             domain.TipoSolicitudValidacionReporte,
			Descripcion:               "Sin usuarios rol Imagen",
			UsuarioCreadorID:          creadorID,
			DepartamentoSolicitanteID: deptSolicitante,
		}
		err := svc.Crear(ctx, ticket)
		if err != nil {
			t.Fatalf("Crear: %v", err)
		}
		if ticket.ResponsableID != nil {
			t.Errorf("se esperaba ticket sin asignar (no hay usuarios rol Imagen), responsable_id = %v", *ticket.ResponsableID)
		}

		var countHistorial, countNotif int
		pool.QueryRow(ctx, `SELECT COUNT(*) FROM historial_reasignaciones WHERE ticket_id = $1`, ticket.ID).Scan(&countHistorial)
		pool.QueryRow(ctx, `SELECT COUNT(*) FROM notificaciones WHERE ticket_id = $1`, ticket.ID).Scan(&countNotif)
		if countHistorial != 0 || countNotif != 0 {
			t.Errorf("historial=%d, notificaciones=%d (esperado 0)", countHistorial, countNotif)
		}
	})

	t.Run("un_solo_usuario_flujo_completo", func(t *testing.T) {
		_, _ = pool.Exec(ctx, `UPDATE departamentos SET es_imagen = false`)
		deptSolicitante := insertarDepartamento(t, pool, "Cardio", false)
		deptImagen := insertarDepartamento(t, pool, "ImagenUnico", true)
		creadorID := insertarUsuario(t, pool, "Pedro", "pedro@test.com", deptSolicitante, domain.RolSolicitante, true)
		responsableID := insertarUsuario(t, pool, "Tecnico", "tecnico@test.com", deptImagen, domain.RolImagen, true)

		ticket := &domain.Ticket{
			TipoSolicitud:             domain.TipoSolicitudAnulacionFactura,
			Descripcion:               "Ticket con un solo usuario Imagen",
			UsuarioCreadorID:          creadorID,
			DepartamentoSolicitanteID: deptSolicitante,
		}
		err := svc.Crear(ctx, ticket)
		if err != nil {
			t.Fatalf("Crear: %v", err)
		}
		if ticket.ResponsableID == nil {
			t.Fatal("se esperaba ticket asignado")
		}
		if *ticket.ResponsableID != responsableID {
			t.Errorf("responsable_id = %s, esperado %s", *ticket.ResponsableID, responsableID)
		}

		var countHistorial int
		pool.QueryRow(ctx, `SELECT COUNT(*) FROM historial_reasignaciones WHERE ticket_id = $1`, ticket.ID).Scan(&countHistorial)
		if countHistorial != 1 {
			t.Errorf("se esperaba 1 registro en historial_reasignaciones, obtuvo %d", countHistorial)
		}

		var countNotif int
		pool.QueryRow(ctx, `SELECT COUNT(*) FROM notificaciones WHERE ticket_id = $1 AND usuario_id = $2 AND tipo = 'asignado'`,
			ticket.ID, responsableID).Scan(&countNotif)
		if countNotif != 1 {
			t.Errorf("se esperaba 1 notificación tipo asignado para el responsable, obtuvo %d", countNotif)
		}
	})
}

// TestTicketService_Crear_ValidaDepartamentoSolicitante comprueba Fase 12: solicitante/imagen vs admin.
func TestTicketService_Crear_ValidaDepartamentoSolicitante(t *testing.T) {
	pool := setupTestDB(t)
	repos := repository.NewRepositories(pool)
	svc := NewTicketService(repos)
	ctx := context.Background()

	t.Run("solicitante_otro_departamento_error", func(t *testing.T) {
		deptA := insertarDepartamento(t, pool, "ValDeptA", false)
		deptB := insertarDepartamento(t, pool, "ValDeptB", false)
		solID := insertarUsuario(t, pool, "SolVal", "solval@test.com", deptA, domain.RolSolicitante, true)
		ticket := &domain.Ticket{
			TipoSolicitud:             domain.TipoSolicitudOtro,
			Descripcion:               "prueba",
			UsuarioCreadorID:          solID,
			DepartamentoSolicitanteID: deptB,
		}
		err := svc.Crear(ctx, ticket)
		if err == nil {
			t.Fatal("esperaba error si departamentoSolicitanteId no coincide con el del creador")
		}
		var em *errores.ErrConMensaje
		if !errors.As(err, &em) {
			t.Fatalf("esperaba ErrConMensaje, obtuvo %v", err)
		}
	})

	t.Run("admin_puede_otro_departamento_solicitante", func(t *testing.T) {
		deptA := insertarDepartamento(t, pool, "AdmDeptA", false)
		deptB := insertarDepartamento(t, pool, "AdmDeptB", false)
		adminID := insertarUsuario(t, pool, "AdmVal", "admval@test.com", deptA, domain.RolAdministrador, true)
		ticket := &domain.Ticket{
			TipoSolicitud:             domain.TipoSolicitudOtro,
			Descripcion:               "admin",
			UsuarioCreadorID:          adminID,
			DepartamentoSolicitanteID: deptB,
		}
		err := svc.Crear(ctx, ticket)
		if err != nil {
			t.Fatalf("admin puede indicar departamento solicitante distinto al suyo: %v", err)
		}
	})
}

// TestTicketService_Listar_Integracion comprueba Listar por rol (5.5.8).
func TestTicketService_Listar_Integracion(t *testing.T) {
	pool := setupTestDB(t)
	repos := repository.NewRepositories(pool)
	svc := NewTicketService(repos)
	ctx := context.Background()

	t.Run("solicitante_con_tickets", func(t *testing.T) {
		dept := insertarDepartamento(t, pool, "DeptSol", false)
		solID := insertarUsuario(t, pool, "Sol", "sol@test.com", dept, domain.RolSolicitante, true)
		insertarTicket(t, pool, solID, dept, nil, domain.EstadoPendiente)
		insertarTicket(t, pool, solID, dept, nil, domain.EstadoEnProceso)

		tickets, err := svc.Listar(ctx, solID, nil)
		if err != nil {
			t.Fatalf("Listar: %v", err)
		}
		if len(tickets) != 2 {
			t.Errorf("se esperaban 2 tickets, obtuvo %d", len(tickets))
		}
		for _, tkt := range tickets {
			if tkt.UsuarioCreadorID != solID {
				t.Errorf("ticket creado por %s, esperado %s", tkt.UsuarioCreadorID, solID)
			}
		}
	})

	t.Run("solicitante_sin_tickets", func(t *testing.T) {
		dept := insertarDepartamento(t, pool, "DeptSol2", false)
		solID := insertarUsuario(t, pool, "Sol2", "sol2@test.com", dept, domain.RolSolicitante, true)

		tickets, err := svc.Listar(ctx, solID, nil)
		if err != nil {
			t.Fatalf("Listar: %v", err)
		}
		if len(tickets) != 0 {
			t.Errorf("se esperaba 0 tickets, obtuvo %d", len(tickets))
		}
	})

	t.Run("imagen_con_tickets", func(t *testing.T) {
		deptSol := insertarDepartamento(t, pool, "DeptSol3", false)
		deptImg := insertarDepartamento(t, pool, "DeptImg", true)
		creadorID := insertarUsuario(t, pool, "Creador", "creador@test.com", deptSol, domain.RolSolicitante, true)
		imgID := insertarUsuario(t, pool, "Img", "img@test.com", deptImg, domain.RolImagen, true)
		insertarTicket(t, pool, creadorID, deptSol, &imgID, domain.EstadoPendiente)
		insertarTicket(t, pool, creadorID, deptSol, &imgID, domain.EstadoEnProceso)

		tickets, err := svc.Listar(ctx, imgID, nil)
		if err != nil {
			t.Fatalf("Listar: %v", err)
		}
		if len(tickets) != 2 {
			t.Errorf("se esperaban 2 tickets en cola Imagen, obtuvo %d", len(tickets))
		}
		for _, tkt := range tickets {
			if tkt.ResponsableID == nil || *tkt.ResponsableID != imgID {
				t.Errorf("ticket responsable %v, esperado %s", tkt.ResponsableID, imgID)
			}
		}
	})

	t.Run("imagen_ve_tickets_asignados_a_colega", func(t *testing.T) {
		deptSol := insertarDepartamento(t, pool, "DeptSolCol", false)
		deptImg := insertarDepartamento(t, pool, "DeptImgCol", true)
		creadorID := insertarUsuario(t, pool, "CreadorCol", "creadorcol@test.com", deptSol, domain.RolSolicitante, true)
		imgA := insertarUsuario(t, pool, "ImgA", "imga@test.com", deptImg, domain.RolImagen, true)
		imgB := insertarUsuario(t, pool, "ImgB", "imgb@test.com", deptImg, domain.RolImagen, true)
		insertarTicket(t, pool, creadorID, deptSol, &imgA, domain.EstadoPendiente)
		insertarTicket(t, pool, creadorID, deptSol, &imgB, domain.EstadoEnProceso)

		ticketsA, err := svc.Listar(ctx, imgA, nil)
		if err != nil {
			t.Fatalf("Listar ImgA: %v", err)
		}
		if len(ticketsA) != 2 {
			t.Errorf("ImgA debería ver la cola del departamento (2 tickets), obtuvo %d", len(ticketsA))
		}
	})

	t.Run("imagen_sin_tickets", func(t *testing.T) {
		deptImg := insertarDepartamento(t, pool, "DeptImg2", true)
		imgID := insertarUsuario(t, pool, "Img2", "img2@test.com", deptImg, domain.RolImagen, true)

		tickets, err := svc.Listar(ctx, imgID, nil)
		if err != nil {
			t.Fatalf("Listar: %v", err)
		}
		if len(tickets) != 0 {
			t.Errorf("se esperaba 0 tickets, obtuvo %d", len(tickets))
		}
	})

	t.Run("admin_sin_filtros", func(t *testing.T) {
		dept := insertarDepartamento(t, pool, "DeptAdmin", false)
		adminID := insertarUsuario(t, pool, "Admin", "admin@test.com", dept, domain.RolAdministrador, true)
		creadorID := insertarUsuario(t, pool, "CreadorA", "creadora@test.com", dept, domain.RolSolicitante, true)
		insertarTicket(t, pool, creadorID, dept, nil, domain.EstadoPendiente)
		insertarTicket(t, pool, creadorID, dept, nil, domain.EstadoFinalizado)

		tickets, err := svc.Listar(ctx, adminID, nil)
		if err != nil {
			t.Fatalf("Listar: %v", err)
		}
		if len(tickets) < 2 {
			t.Errorf("admin sin filtros: se esperaban al menos 2 tickets, obtuvo %d", len(tickets))
		}
	})

	t.Run("admin_con_filtros", func(t *testing.T) {
		dept := insertarDepartamento(t, pool, "DeptAdmin2", false)
		adminID := insertarUsuario(t, pool, "Admin2", "admin2@test.com", dept, domain.RolAdministrador, true)
		creadorID := insertarUsuario(t, pool, "CreadorB", "creadorb@test.com", dept, domain.RolSolicitante, true)
		insertarTicket(t, pool, creadorID, dept, nil, domain.EstadoPendiente)
		insertarTicket(t, pool, creadorID, dept, nil, domain.EstadoFinalizado)

		estadoPend := domain.EstadoPendiente
		filtros := &repository.TicketFiltros{Estado: &estadoPend}
		tickets, err := svc.Listar(ctx, adminID, filtros)
		if err != nil {
			t.Fatalf("Listar: %v", err)
		}
		for _, tkt := range tickets {
			if tkt.Estado != domain.EstadoPendiente {
				t.Errorf("filtro estado=pendiente: ticket con estado %s", tkt.Estado)
			}
		}
	})
}
