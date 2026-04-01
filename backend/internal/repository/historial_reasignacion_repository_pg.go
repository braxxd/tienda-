package repository

import (
	"context"

	"sistema-tickets/backend/internal/database"
	"sistema-tickets/backend/internal/domain"
)

// HistorialReasignacionRepositoryPg implementa HistorialReasignacionRepository usando PostgreSQL.
type HistorialReasignacionRepositoryPg struct {
	db database.Querier
}

// NewHistorialReasignacionRepository crea un repositorio de historial de reasignaciones con el querier dado (pool o tx).
func NewHistorialReasignacionRepository(db database.Querier) *HistorialReasignacionRepositoryPg {
	return &HistorialReasignacionRepositoryPg{db: db}
}

// Registrar inserta un registro en historial_reasignaciones (llamado desde el servicio al reasignar responsable).
func (r *HistorialReasignacionRepositoryPg) Registrar(ctx context.Context, h *domain.HistorialReasignacion) error {
	q := `INSERT INTO historial_reasignaciones (ticket_id, responsable_anterior_id, responsable_nuevo_id, usuario_reasigno_id)
		  VALUES ($1, $2, $3, $4)
		  RETURNING id, creado_en`
	return r.db.QueryRow(ctx, q, h.TicketID, h.ResponsableAnteriorID, h.ResponsableNuevoID, h.UsuarioReasignoID).Scan(&h.ID, &h.CreadoEn)
}

// ListarPorTicket devuelve el historial de reasignaciones del ticket ordenado por fecha.
func (r *HistorialReasignacionRepositoryPg) ListarPorTicket(ctx context.Context, ticketID string) ([]domain.HistorialReasignacion, error) {
	q := `SELECT id, ticket_id, responsable_anterior_id, responsable_nuevo_id, usuario_reasigno_id, creado_en
		  FROM historial_reasignaciones WHERE ticket_id = $1 ORDER BY creado_en ASC`
	rows, err := r.db.Query(ctx, q, ticketID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []domain.HistorialReasignacion
	for rows.Next() {
		var h domain.HistorialReasignacion
		if err := rows.Scan(&h.ID, &h.TicketID, &h.ResponsableAnteriorID, &h.ResponsableNuevoID, &h.UsuarioReasignoID, &h.CreadoEn); err != nil {
			return nil, err
		}
		list = append(list, h)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return list, nil
}
