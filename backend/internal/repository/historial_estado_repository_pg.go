package repository

import (
	"context"

	"sistema-tickets/backend/internal/database"
	"sistema-tickets/backend/internal/domain"
)

// HistorialEstadoRepositoryPg implementa HistorialEstadoRepository usando PostgreSQL.
type HistorialEstadoRepositoryPg struct {
	db database.Querier
}

// NewHistorialEstadoRepository crea un repositorio de historial de estados con el querier dado (pool o tx).
func NewHistorialEstadoRepository(db database.Querier) *HistorialEstadoRepositoryPg {
	return &HistorialEstadoRepositoryPg{db: db}
}

// Registrar inserta un registro en historial_estados (llamado desde el servicio al cambiar estado del ticket).
func (r *HistorialEstadoRepositoryPg) Registrar(ctx context.Context, h *domain.HistorialEstado) error {
	q := `INSERT INTO historial_estados (ticket_id, estado_anterior, estado_nuevo, usuario_id)
		  VALUES ($1, $2, $3, $4)
		  RETURNING id, creado_en`
	return r.db.QueryRow(ctx, q, h.TicketID, h.EstadoAnterior, h.EstadoNuevo, h.UsuarioID).Scan(&h.ID, &h.CreadoEn)
}

// ListarPorTicket devuelve el historial de estados del ticket ordenado por fecha.
func (r *HistorialEstadoRepositoryPg) ListarPorTicket(ctx context.Context, ticketID string) ([]domain.HistorialEstado, error) {
	q := `SELECT id, ticket_id, estado_anterior, estado_nuevo, usuario_id, creado_en
		  FROM historial_estados WHERE ticket_id = $1 ORDER BY creado_en ASC`
	rows, err := r.db.Query(ctx, q, ticketID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []domain.HistorialEstado
	for rows.Next() {
		var h domain.HistorialEstado
		if err := rows.Scan(&h.ID, &h.TicketID, &h.EstadoAnterior, &h.EstadoNuevo, &h.UsuarioID, &h.CreadoEn); err != nil {
			return nil, err
		}
		list = append(list, h)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return list, nil
}
