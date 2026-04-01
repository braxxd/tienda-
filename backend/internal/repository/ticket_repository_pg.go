package repository

import (
	"context"
	"errors"
	"strconv"
	"strings"
	"time"

	"sistema-tickets/backend/internal/database"
	"sistema-tickets/backend/internal/domain"

	"github.com/jackc/pgx/v5"
)

const columnasTicket = `id, tipo_solicitud, descripcion, usuario_creador_id, departamento_solicitante_id,
	responsable_id, estado, fecha_creacion, fecha_cierre, creado_en, actualizado_en`

// columnasTicketDesdeT es la misma proyección con alias de tabla (consultas con JOIN).
const columnasTicketDesdeT = `t.id, t.tipo_solicitud, t.descripcion, t.usuario_creador_id, t.departamento_solicitante_id,
	t.responsable_id, t.estado, t.fecha_creacion, t.fecha_cierre, t.creado_en, t.actualizado_en`

// TicketRepositoryPg implementa TicketRepository usando PostgreSQL.
type TicketRepositoryPg struct {
	db database.Querier
}

// NewTicketRepository crea un repositorio de tickets con el querier dado (pool o tx).
func NewTicketRepository(db database.Querier) *TicketRepositoryPg {
	return &TicketRepositoryPg{db: db}
}

// Crear inserta un ticket y asigna ID, FechaCreacion, CreadoEn y ActualizadoEn al struct.
func (r *TicketRepositoryPg) Crear(ctx context.Context, t *domain.Ticket) error {
	q := `INSERT INTO tickets (tipo_solicitud, descripcion, usuario_creador_id, departamento_solicitante_id, responsable_id, estado, fecha_cierre)
		  VALUES ($1, $2, $3, $4, $5, $6, $7)
		  RETURNING id, fecha_creacion, creado_en, actualizado_en`
	return r.db.QueryRow(ctx, q,
		t.TipoSolicitud, t.Descripcion, t.UsuarioCreadorID, t.DepartamentoSolicitanteID,
		t.ResponsableID, t.Estado, t.FechaCierre,
	).Scan(&t.ID, &t.FechaCreacion, &t.CreadoEn, &t.ActualizadoEn)
}

// ObtenerPorID devuelve un ticket por su ID, o nil si no existe.
func (r *TicketRepositoryPg) ObtenerPorID(ctx context.Context, id string) (*domain.Ticket, error) {
	q := `SELECT ` + columnasTicket + ` FROM tickets WHERE id = $1`
	return r.scanTicket(r.db.QueryRow(ctx, q, id))
}

// ListarPorCreador devuelve los tickets creados por el usuario.
func (r *TicketRepositoryPg) ListarPorCreador(ctx context.Context, usuarioID string) ([]domain.Ticket, error) {
	q := `SELECT ` + columnasTicket + ` FROM tickets WHERE usuario_creador_id = $1 ORDER BY fecha_creacion DESC`
	return r.listarTickets(ctx, q, usuarioID)
}

// ListarPorResponsable devuelve los tickets asignados al responsable.
func (r *TicketRepositoryPg) ListarPorResponsable(ctx context.Context, responsableID string) ([]domain.Ticket, error) {
	q := `SELECT ` + columnasTicket + ` FROM tickets WHERE responsable_id = $1 ORDER BY fecha_creacion DESC`
	return r.listarTickets(ctx, q, responsableID)
}

// ListarPorDepartamentoImagen devuelve tickets cuyo responsable (usuarios) tiene departamento_id = departamentoImagenID.
// tickets INNER JOIN usuarios resp ON resp.id = t.responsable_id; excluye filas sin responsable (IS NOT NULL explícito).
// La comprobación es_imagen del departamento la hace TicketService antes de llamar aquí.
func (r *TicketRepositoryPg) ListarPorDepartamentoImagen(ctx context.Context, departamentoImagenID string) ([]domain.Ticket, error) {
	q := `SELECT ` + columnasTicketDesdeT + ` FROM tickets t
		INNER JOIN usuarios resp ON resp.id = t.responsable_id
		WHERE t.responsable_id IS NOT NULL
		AND resp.departamento_id = $1
		ORDER BY t.fecha_creacion DESC`
	return r.listarTickets(ctx, q, departamentoImagenID)
}

// ListarTodos devuelve tickets con filtros opcionales (admin). Filtros nil = todos.
func (r *TicketRepositoryPg) ListarTodos(ctx context.Context, filtros *TicketFiltros) ([]domain.Ticket, error) {
	q := `SELECT ` + columnasTicket + ` FROM tickets`
	var args []interface{}
	if filtros != nil {
		var conds []string
		pos := 1
		if filtros.Estado != nil {
			conds = append(conds, "estado = $"+strconv.Itoa(pos))
			args = append(args, *filtros.Estado)
			pos++
		}
		if filtros.TipoSolicitud != nil {
			conds = append(conds, "tipo_solicitud = $"+strconv.Itoa(pos))
			args = append(args, *filtros.TipoSolicitud)
			pos++
		}
		if filtros.DepartamentoSolicitanteID != nil {
			conds = append(conds, "departamento_solicitante_id = $"+strconv.Itoa(pos))
			args = append(args, *filtros.DepartamentoSolicitanteID)
			pos++
		}
		if filtros.UsuarioCreadorID != nil {
			conds = append(conds, "usuario_creador_id = $"+strconv.Itoa(pos))
			args = append(args, *filtros.UsuarioCreadorID)
			pos++
		}
		if filtros.ResponsableID != nil {
			conds = append(conds, "responsable_id = $"+strconv.Itoa(pos))
			args = append(args, *filtros.ResponsableID)
			pos++
		}
		if len(conds) > 0 {
			q += " WHERE " + strings.Join(conds, " AND ")
		}
	}
	q += " ORDER BY fecha_creacion DESC"
	if len(args) == 0 {
		rows, err := r.db.Query(ctx, q)
		if err != nil {
			return nil, err
		}
		defer rows.Close()
		return r.scanTickets(rows)
	}
	rows, err := r.db.Query(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return r.scanTickets(rows)
}

// ActualizarEstado actualiza estado y opcionalmente fecha_cierre del ticket.
func (r *TicketRepositoryPg) ActualizarEstado(ctx context.Context, id string, estado domain.EstadoTicket, fechaCierre *time.Time) error {
	q := `UPDATE tickets SET estado = $1, fecha_cierre = $2, actualizado_en = NOW() WHERE id = $3`
	_, err := r.db.Exec(ctx, q, estado, fechaCierre, id)
	return err
}

// AsignarResponsable asigna o reasigna el responsable del ticket.
func (r *TicketRepositoryPg) AsignarResponsable(ctx context.Context, ticketID, responsableID string) error {
	q := `UPDATE tickets SET responsable_id = $1, actualizado_en = NOW() WHERE id = $2`
	_, err := r.db.Exec(ctx, q, responsableID, ticketID)
	return err
}

// ContarAltasPorDiaPorCreador agrupa altas por día (UTC) para el creador indicado.
func (r *TicketRepositoryPg) ContarAltasPorDiaPorCreador(ctx context.Context, usuarioCreadorID string, desdeUTC, hastaExclUTC time.Time) ([]DiaCantidad, error) {
	q := `SELECT (fecha_creacion AT TIME ZONE 'UTC')::date AS d, COUNT(*)::int
		FROM tickets
		WHERE usuario_creador_id = $1
		AND fecha_creacion >= $2 AND fecha_creacion < $3
		GROUP BY d
		ORDER BY d`
	rows, err := r.db.Query(ctx, q, usuarioCreadorID, desdeUTC, hastaExclUTC)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanDiaCantidadRows(rows)
}

// ContarAltasPorDiaDepartamentoImagen alinea el alcance a ListarPorDepartamentoImagen.
func (r *TicketRepositoryPg) ContarAltasPorDiaDepartamentoImagen(ctx context.Context, departamentoImagenID string, desdeUTC, hastaExclUTC time.Time) ([]DiaCantidad, error) {
	q := `SELECT (t.fecha_creacion AT TIME ZONE 'UTC')::date AS d, COUNT(*)::int
		FROM tickets t
		INNER JOIN usuarios resp ON resp.id = t.responsable_id
		WHERE t.responsable_id IS NOT NULL
		AND resp.departamento_id = $1
		AND t.fecha_creacion >= $2 AND t.fecha_creacion < $3
		GROUP BY d
		ORDER BY d`
	rows, err := r.db.Query(ctx, q, departamentoImagenID, desdeUTC, hastaExclUTC)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanDiaCantidadRows(rows)
}

// ContarAltasPorDiaTodos cuenta todas las altas en rango (administrador).
func (r *TicketRepositoryPg) ContarAltasPorDiaTodos(ctx context.Context, desdeUTC, hastaExclUTC time.Time) ([]DiaCantidad, error) {
	q := `SELECT (fecha_creacion AT TIME ZONE 'UTC')::date AS d, COUNT(*)::int
		FROM tickets
		WHERE fecha_creacion >= $1 AND fecha_creacion < $2
		GROUP BY d
		ORDER BY d`
	rows, err := r.db.Query(ctx, q, desdeUTC, hastaExclUTC)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanDiaCantidadRows(rows)
}

func scanDiaCantidadRows(rows pgx.Rows) ([]DiaCantidad, error) {
	var list []DiaCantidad
	for rows.Next() {
		var d time.Time
		var c int
		if err := rows.Scan(&d, &c); err != nil {
			return nil, err
		}
		list = append(list, DiaCantidad{Dia: d.UTC(), Cantidad: c})
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return list, nil
}

func (r *TicketRepositoryPg) scanTicket(row pgx.Row) (*domain.Ticket, error) {
	var t domain.Ticket
	err := row.Scan(&t.ID, &t.TipoSolicitud, &t.Descripcion, &t.UsuarioCreadorID, &t.DepartamentoSolicitanteID,
		&t.ResponsableID, &t.Estado, &t.FechaCreacion, &t.FechaCierre, &t.CreadoEn, &t.ActualizadoEn)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &t, nil
}

func (r *TicketRepositoryPg) listarTickets(ctx context.Context, q string, args ...interface{}) ([]domain.Ticket, error) {
	rows, err := r.db.Query(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return r.scanTickets(rows)
}

func (r *TicketRepositoryPg) scanTickets(rows pgx.Rows) ([]domain.Ticket, error) {
	var list []domain.Ticket
	for rows.Next() {
		var t domain.Ticket
		if err := rows.Scan(&t.ID, &t.TipoSolicitud, &t.Descripcion, &t.UsuarioCreadorID, &t.DepartamentoSolicitanteID,
			&t.ResponsableID, &t.Estado, &t.FechaCreacion, &t.FechaCierre, &t.CreadoEn, &t.ActualizadoEn); err != nil {
			return nil, err
		}
		list = append(list, t)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return list, nil
}
