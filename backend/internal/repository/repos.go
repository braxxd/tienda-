package repository

import (
	"context"

	"sistema-tickets/backend/internal/database"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Repositories agrupa todos los repositorios inyectados con el pool (sin variables globales).
// Se construye en run() de main.go y se pasa al handler o router.
type Repositories struct {
	pool                  *pgxpool.Pool
	Departamento          DepartamentoRepository
	Usuario               UsuarioRepository
	TokenRefresh          TokenRefreshRepository
	Ticket                TicketRepository
	Mensaje               MensajeRepository
	Adjunto               AdjuntoRepository
	Notificacion          NotificacionRepository
	HistorialEstado       HistorialEstadoRepository
	HistorialReasignacion HistorialReasignacionRepository
	Auditoria             AuditoriaRepository
}

// NewRepositories crea todos los repositorios con el pool dado.
func NewRepositories(pool *pgxpool.Pool) *Repositories {
	return &Repositories{
		pool:                  pool,
		Departamento:          NewDepartamentoRepository(pool),
		Usuario:               NewUsuarioRepository(pool),
		TokenRefresh:          NewTokenRefreshRepository(pool),
		Ticket:                NewTicketRepository(pool),
		Mensaje:               NewMensajeRepository(pool),
		Adjunto:               NewAdjuntoRepository(pool),
		Notificacion:          NewNotificacionRepository(pool),
		HistorialEstado:       NewHistorialEstadoRepository(pool),
		HistorialReasignacion: NewHistorialReasignacionRepository(pool),
		Auditoria:             NewAuditoriaRepository(pool),
	}
}

// RunInTransaction ejecuta fn con repositorios que usan la misma transacción.
// Útil para operaciones que tocan varias tablas (ej. crear ticket + asignar responsable + historial + notificación).
// Si fn devuelve error, se hace rollback; si no, commit.
func (r *Repositories) RunInTransaction(ctx context.Context, fn func(*Repositories) error) error {
	return database.RunInTransaction(ctx, r.pool, func(tx pgx.Tx) error {
		reposTx := &Repositories{
			pool:                  r.pool,
			Departamento:          NewDepartamentoRepository(tx),
			Usuario:               NewUsuarioRepository(tx),
			TokenRefresh:          NewTokenRefreshRepository(tx),
			Ticket:                NewTicketRepository(tx),
			Mensaje:               NewMensajeRepository(tx),
			Adjunto:               NewAdjuntoRepository(tx),
			Notificacion:          NewNotificacionRepository(tx),
			HistorialEstado:       NewHistorialEstadoRepository(tx),
			HistorialReasignacion: NewHistorialReasignacionRepository(tx),
			Auditoria:             NewAuditoriaRepository(tx),
		}
		return fn(reposTx)
	})
}
