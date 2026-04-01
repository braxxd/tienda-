package repository

import (
	"context"
	"database/sql"
	"errors"

	"sistema-tickets/backend/internal/database"
	"sistema-tickets/backend/internal/domain"

	"github.com/jackc/pgx/v5"
)

// UsuarioRepositoryPg implementa UsuarioRepository usando PostgreSQL.
type UsuarioRepositoryPg struct {
	db database.Querier
}

// NewUsuarioRepository crea un repositorio de usuarios con el querier dado (pool o tx).
func NewUsuarioRepository(db database.Querier) *UsuarioRepositoryPg {
	return &UsuarioRepositoryPg{db: db}
}

// Crear inserta un usuario y asigna el ID y CreadoEn generados al struct.
// password_hash se persiste si PasswordHash no está vacío; si no, NULL en BD.
func (r *UsuarioRepositoryPg) Crear(ctx context.Context, u *domain.Usuario) error {
	hashArg := hashArgDesdeString(u.PasswordHash)
	q := `INSERT INTO usuarios (nombre, email, departamento_id, rol, activo, password_hash)
		  VALUES ($1, $2, $3, $4, $5, $6)
		  RETURNING id, creado_en`
	return r.db.QueryRow(ctx, q,
		u.Nombre, u.Email, u.DepartamentoID, u.Rol, u.Activo, hashArg,
	).Scan(&u.ID, &u.CreadoEn)
}

// ObtenerPorID devuelve un usuario por su ID, o nil si no existe (incluye password_hash para uso interno).
func (r *UsuarioRepositoryPg) ObtenerPorID(ctx context.Context, id string) (*domain.Usuario, error) {
	q := `SELECT id, nombre, email, departamento_id, rol, activo, password_hash, creado_en, actualizado_en
		  FROM usuarios WHERE id = $1`
	return r.scanUsuarioConHash(r.db.QueryRow(ctx, q, id))
}

// ObtenerPorEmail devuelve un usuario por su email, o nil si no existe (incluye password_hash para login).
func (r *UsuarioRepositoryPg) ObtenerPorEmail(ctx context.Context, email string) (*domain.Usuario, error) {
	q := `SELECT id, nombre, email, departamento_id, rol, activo, password_hash, creado_en, actualizado_en
		  FROM usuarios WHERE email = $1`
	return r.scanUsuarioConHash(r.db.QueryRow(ctx, q, email))
}

// Listar devuelve todos los usuarios ordenados por nombre (no selecciona password_hash).
func (r *UsuarioRepositoryPg) Listar(ctx context.Context) ([]domain.Usuario, error) {
	q := `SELECT id, nombre, email, departamento_id, rol, activo, creado_en, actualizado_en
		  FROM usuarios ORDER BY nombre`
	rows, err := r.db.Query(ctx, q)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return r.scanUsuarios(rows)
}

// ListarPorDepartamento devuelve todos los usuarios del departamento indicado (sin password_hash).
func (r *UsuarioRepositoryPg) ListarPorDepartamento(ctx context.Context, departamentoID string) ([]domain.Usuario, error) {
	q := `SELECT id, nombre, email, departamento_id, rol, activo, creado_en, actualizado_en
		  FROM usuarios WHERE departamento_id = $1 ORDER BY nombre`
	rows, err := r.db.Query(ctx, q, departamentoID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return r.scanUsuarios(rows)
}

// ListarActivosPorRol devuelve todos los usuarios activos con el rol indicado (sin password_hash).
func (r *UsuarioRepositoryPg) ListarActivosPorRol(ctx context.Context, rol domain.RolUsuario) ([]domain.Usuario, error) {
	q := `SELECT id, nombre, email, departamento_id, rol, activo, creado_en, actualizado_en
		  FROM usuarios WHERE rol = $1 AND activo = true ORDER BY nombre`
	rows, err := r.db.Query(ctx, q, rol)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return r.scanUsuarios(rows)
}

// ListarActivosPorRolEnDepartamento devuelve usuarios activos con el rol indicado en el departamento dado (sin password_hash).
// Usado para Round Robin en asignación de tickets (5.4.4).
func (r *UsuarioRepositoryPg) ListarActivosPorRolEnDepartamento(ctx context.Context, rol domain.RolUsuario, departamentoID string) ([]domain.Usuario, error) {
	q := `SELECT id, nombre, email, departamento_id, rol, activo, creado_en, actualizado_en
		  FROM usuarios WHERE rol = $1 AND activo = true AND departamento_id = $2 ORDER BY nombre`
	rows, err := r.db.Query(ctx, q, rol, departamentoID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return r.scanUsuarios(rows)
}

// Actualizar actualiza un usuario por ID y devuelve el actualizado_en del servidor en el struct.
// password_hash: NULL en BD si PasswordHash vacío en el struct; si no vacío, persiste el hash.
func (r *UsuarioRepositoryPg) Actualizar(ctx context.Context, u *domain.Usuario) error {
	hashArg := hashArgDesdeString(u.PasswordHash)
	q := `UPDATE usuarios
		  SET nombre = $1, email = $2, departamento_id = $3, rol = $4, activo = $5, password_hash = $6, actualizado_en = NOW()
		  WHERE id = $7
		  RETURNING actualizado_en`
	err := r.db.QueryRow(ctx, q, u.Nombre, u.Email, u.DepartamentoID, u.Rol, u.Activo, hashArg, u.ID).Scan(&u.ActualizadoEn)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return pgx.ErrNoRows
		}
		return err
	}
	return nil
}

func hashArgDesdeString(passwordHash string) interface{} {
	if passwordHash == "" {
		return nil
	}
	return passwordHash
}

func (r *UsuarioRepositoryPg) scanUsuarioConHash(row pgx.Row) (*domain.Usuario, error) {
	var u domain.Usuario
	var ph sql.NullString
	err := row.Scan(&u.ID, &u.Nombre, &u.Email, &u.DepartamentoID, &u.Rol, &u.Activo, &ph, &u.CreadoEn, &u.ActualizadoEn)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	if ph.Valid {
		u.PasswordHash = ph.String
	}
	return &u, nil
}

func (r *UsuarioRepositoryPg) scanUsuarios(rows pgx.Rows) ([]domain.Usuario, error) {
	var list []domain.Usuario
	for rows.Next() {
		var u domain.Usuario
		if err := rows.Scan(&u.ID, &u.Nombre, &u.Email, &u.DepartamentoID, &u.Rol, &u.Activo, &u.CreadoEn, &u.ActualizadoEn); err != nil {
			return nil, err
		}
		list = append(list, u)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return list, nil
}
