package repository

import (
	"context"

	"sistema-tickets/backend/internal/database"
	"sistema-tickets/backend/internal/domain"
)

// MensajeRepositoryPg implementa MensajeRepository usando PostgreSQL.
type MensajeRepositoryPg struct {
	db database.Querier
}

// NewMensajeRepository crea un repositorio de mensajes con el querier dado (pool o tx).
func NewMensajeRepository(db database.Querier) *MensajeRepositoryPg {
	return &MensajeRepositoryPg{db: db}
}

// Crear inserta un mensaje y asigna el ID y CreadoEn generados al struct.
func (r *MensajeRepositoryPg) Crear(ctx context.Context, m *domain.Mensaje) error {
	q := `INSERT INTO mensajes (ticket_id, usuario_id, contenido)
		  VALUES ($1, $2, $3)
		  RETURNING id, creado_en`
	return r.db.QueryRow(ctx, q, m.TicketID, m.UsuarioID, m.Contenido).Scan(&m.ID, &m.CreadoEn)
}

// ListarPorTicket devuelve los mensajes del ticket ordenados por fecha de creación (cronológico).
func (r *MensajeRepositoryPg) ListarPorTicket(ctx context.Context, ticketID string) ([]domain.Mensaje, error) {
	q := `SELECT id, ticket_id, usuario_id, contenido, creado_en
		  FROM mensajes WHERE ticket_id = $1 ORDER BY creado_en ASC`
	rows, err := r.db.Query(ctx, q, ticketID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []domain.Mensaje
	for rows.Next() {
		var m domain.Mensaje
		if err := rows.Scan(&m.ID, &m.TicketID, &m.UsuarioID, &m.Contenido, &m.CreadoEn); err != nil {
			return nil, err
		}
		list = append(list, m)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return list, nil
}
