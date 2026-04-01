package repository

import (
	"context"
	"errors"

	"sistema-tickets/backend/internal/database"
	"sistema-tickets/backend/internal/domain"

	"github.com/jackc/pgx/v5"
)

// AdjuntoRepositoryPg implementa AdjuntoRepository usando PostgreSQL.
type AdjuntoRepositoryPg struct {
	db database.Querier
}

// NewAdjuntoRepository crea un repositorio de adjuntos con el querier dado (pool o tx).
func NewAdjuntoRepository(db database.Querier) *AdjuntoRepositoryPg {
	return &AdjuntoRepositoryPg{db: db}
}

// Crear inserta un adjunto y asigna el ID y CreadoEn generados al struct.
func (r *AdjuntoRepositoryPg) Crear(ctx context.Context, a *domain.Adjunto) error {
	q := `INSERT INTO adjuntos (ticket_id, mensaje_id, nombre_archivo, ruta_almacenamiento, tipo_mime, tamano_bytes, subido_por_id)
		  VALUES ($1, $2, $3, $4, $5, $6, $7)
		  RETURNING id, creado_en`
	return r.db.QueryRow(ctx, q,
		a.TicketID, a.MensajeID, a.NombreArchivo, a.RutaAlmacenamiento, a.TipoMime, a.TamanoBytes, a.SubidoPorID,
	).Scan(&a.ID, &a.CreadoEn)
}

// ListarPorTicket devuelve los adjuntos del ticket ordenados por fecha de creación.
func (r *AdjuntoRepositoryPg) ListarPorTicket(ctx context.Context, ticketID string) ([]domain.Adjunto, error) {
	q := `SELECT id, ticket_id, mensaje_id, nombre_archivo, ruta_almacenamiento, tipo_mime, tamano_bytes, subido_por_id, creado_en
		  FROM adjuntos WHERE ticket_id = $1 ORDER BY creado_en ASC`
	rows, err := r.db.Query(ctx, q, ticketID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []domain.Adjunto
	for rows.Next() {
		var a domain.Adjunto
		if err := rows.Scan(&a.ID, &a.TicketID, &a.MensajeID, &a.NombreArchivo, &a.RutaAlmacenamiento, &a.TipoMime, &a.TamanoBytes, &a.SubidoPorID, &a.CreadoEn); err != nil {
			return nil, err
		}
		list = append(list, a)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return list, nil
}

// ObtenerPorID devuelve un adjunto por su ID (para descarga), o nil si no existe.
func (r *AdjuntoRepositoryPg) ObtenerPorID(ctx context.Context, id string) (*domain.Adjunto, error) {
	q := `SELECT id, ticket_id, mensaje_id, nombre_archivo, ruta_almacenamiento, tipo_mime, tamano_bytes, subido_por_id, creado_en
		  FROM adjuntos WHERE id = $1`
	var a domain.Adjunto
	err := r.db.QueryRow(ctx, q, id).Scan(&a.ID, &a.TicketID, &a.MensajeID, &a.NombreArchivo, &a.RutaAlmacenamiento, &a.TipoMime, &a.TamanoBytes, &a.SubidoPorID, &a.CreadoEn)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &a, nil
}
