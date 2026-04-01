package repository

import (
	"context"
	"errors"

	"sistema-tickets/backend/internal/database"
	"sistema-tickets/backend/internal/domain"

	"github.com/jackc/pgx/v5"
)

// TokenRefreshRepositoryPg implementa TokenRefreshRepository usando PostgreSQL.
type TokenRefreshRepositoryPg struct {
	db database.Querier
}

// NewTokenRefreshRepository crea un repositorio de refresh tokens con el querier dado (pool o tx).
func NewTokenRefreshRepository(db database.Querier) *TokenRefreshRepositoryPg {
	return &TokenRefreshRepositoryPg{db: db}
}

// Crear inserta un refresh token y asigna el ID y CreadoEn generados al struct.
func (r *TokenRefreshRepositoryPg) Crear(ctx context.Context, t *domain.TokenRefresh) error {
	q := `INSERT INTO tokens_refresh (usuario_id, token_hash, expira_en, revocado)
		  VALUES ($1, $2, $3, $4)
		  RETURNING id, creado_en`
	return r.db.QueryRow(ctx, q, t.UsuarioID, t.TokenHash, t.ExpiraEn, t.Revocado).Scan(&t.ID, &t.CreadoEn)
}

// ObtenerPorTokenHash devuelve el token por su hash, o nil si no existe.
func (r *TokenRefreshRepositoryPg) ObtenerPorTokenHash(ctx context.Context, tokenHash string) (*domain.TokenRefresh, error) {
	q := `SELECT id, usuario_id, token_hash, expira_en, revocado, creado_en
		  FROM tokens_refresh WHERE token_hash = $1`
	var t domain.TokenRefresh
	err := r.db.QueryRow(ctx, q, tokenHash).Scan(&t.ID, &t.UsuarioID, &t.TokenHash, &t.ExpiraEn, &t.Revocado, &t.CreadoEn)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &t, nil
}

// RevocarPorID marca como revocado el token con el ID indicado.
func (r *TokenRefreshRepositoryPg) RevocarPorID(ctx context.Context, id string) error {
	q := `UPDATE tokens_refresh SET revocado = true WHERE id = $1`
	_, err := r.db.Exec(ctx, q, id)
	return err
}

// RevocarTodosDelUsuario marca como revocados todos los refresh tokens del usuario.
func (r *TokenRefreshRepositoryPg) RevocarTodosDelUsuario(ctx context.Context, usuarioID string) error {
	q := `UPDATE tokens_refresh SET revocado = true WHERE usuario_id = $1`
	_, err := r.db.Exec(ctx, q, usuarioID)
	return err
}

// EliminarExpirados borra los tokens cuya expiración ya pasó y devuelve la cantidad eliminada.
func (r *TokenRefreshRepositoryPg) EliminarExpirados(ctx context.Context) (int64, error) {
	q := `DELETE FROM tokens_refresh WHERE expira_en < NOW()`
	cmd, err := r.db.Exec(ctx, q)
	if err != nil {
		return 0, err
	}
	return cmd.RowsAffected(), nil
}
