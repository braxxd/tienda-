package repository

import (
	"context"
	"errors"

	"sistema-tickets/backend/internal/database"
	"sistema-tickets/backend/internal/domain"

	"github.com/jackc/pgx/v5"
)

// NotificacionRepositoryPg implementa NotificacionRepository usando PostgreSQL.
type NotificacionRepositoryPg struct {
	db database.Querier
}

// NewNotificacionRepository crea un repositorio de notificaciones con el querier dado (pool o tx).
func NewNotificacionRepository(db database.Querier) *NotificacionRepositoryPg {
	return &NotificacionRepositoryPg{db: db}
}

// Crear inserta una notificación y asigna el ID y CreadoEn generados al struct.
func (r *NotificacionRepositoryPg) Crear(ctx context.Context, n *domain.Notificacion) error {
	q := `INSERT INTO notificaciones (usuario_id, ticket_id, tipo, leida)
		  VALUES ($1, $2, $3, $4)
		  RETURNING id, creado_en`
	return r.db.QueryRow(ctx, q, n.UsuarioID, n.TicketID, n.Tipo, n.Leida).Scan(&n.ID, &n.CreadoEn)
}

// ObtenerPorID devuelve una notificación por su ID, o nil si no existe.
func (r *NotificacionRepositoryPg) ObtenerPorID(ctx context.Context, id string) (*domain.Notificacion, error) {
	q := `SELECT id, usuario_id, ticket_id, tipo, leida, creado_en FROM notificaciones WHERE id = $1`
	var n domain.Notificacion
	err := r.db.QueryRow(ctx, q, id).Scan(&n.ID, &n.UsuarioID, &n.TicketID, &n.Tipo, &n.Leida, &n.CreadoEn)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &n, nil
}

// ListarPorUsuario devuelve las notificaciones del usuario; si soloNoLeidas es true, solo las no leídas.
func (r *NotificacionRepositoryPg) ListarPorUsuario(ctx context.Context, usuarioID string, soloNoLeidas bool) ([]domain.Notificacion, error) {
	q := `SELECT id, usuario_id, ticket_id, tipo, leida, creado_en
		  FROM notificaciones WHERE usuario_id = $1`
	args := []interface{}{usuarioID}
	if soloNoLeidas {
		q += ` AND leida = false`
	}
	q += ` ORDER BY creado_en DESC`
	rows, err := r.db.Query(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []domain.Notificacion
	for rows.Next() {
		var n domain.Notificacion
		if err := rows.Scan(&n.ID, &n.UsuarioID, &n.TicketID, &n.Tipo, &n.Leida, &n.CreadoEn); err != nil {
			return nil, err
		}
		list = append(list, n)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return list, nil
}

// MarcarComoLeida marca una notificación como leída por su ID.
func (r *NotificacionRepositoryPg) MarcarComoLeida(ctx context.Context, id string) error {
	q := `UPDATE notificaciones SET leida = true WHERE id = $1`
	_, err := r.db.Exec(ctx, q, id)
	return err
}

// MarcarTodasComoLeidas marca todas las notificaciones del usuario como leídas.
func (r *NotificacionRepositoryPg) MarcarTodasComoLeidas(ctx context.Context, usuarioID string) error {
	q := `UPDATE notificaciones SET leida = true WHERE usuario_id = $1`
	_, err := r.db.Exec(ctx, q, usuarioID)
	return err
}
