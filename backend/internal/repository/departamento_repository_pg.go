package repository

import (
	"context"
	"errors"

	"sistema-tickets/backend/internal/database"
	"sistema-tickets/backend/internal/domain"

	"github.com/jackc/pgx/v5"
)

// DepartamentoRepositoryPg implementa DepartamentoRepository usando PostgreSQL.
type DepartamentoRepositoryPg struct {
	db database.Querier
}

// NewDepartamentoRepository crea un repositorio de departamentos con el querier dado (pool o tx).
func NewDepartamentoRepository(db database.Querier) *DepartamentoRepositoryPg {
	return &DepartamentoRepositoryPg{db: db}
}

// Listar devuelve todos los departamentos ordenados por nombre.
func (r *DepartamentoRepositoryPg) Listar(ctx context.Context) ([]domain.Departamento, error) {
	q := `SELECT id, nombre, es_imagen, creado_en FROM departamentos ORDER BY nombre`
	rows, err := r.db.Query(ctx, q)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var list []domain.Departamento
	for rows.Next() {
		var d domain.Departamento
		if err := rows.Scan(&d.ID, &d.Nombre, &d.EsImagen, &d.CreadoEn); err != nil {
			return nil, err
		}
		list = append(list, d)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return list, nil
}

// ObtenerPorID devuelve un departamento por su ID, o nil si no existe.
func (r *DepartamentoRepositoryPg) ObtenerPorID(ctx context.Context, id string) (*domain.Departamento, error) {
	q := `SELECT id, nombre, es_imagen, creado_en FROM departamentos WHERE id = $1`
	var d domain.Departamento
	err := r.db.QueryRow(ctx, q, id).Scan(&d.ID, &d.Nombre, &d.EsImagen, &d.CreadoEn)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &d, nil
}

// ObtenerDepartamentoImagen devuelve el departamento marcado como Imagen (para Round Robin).
// Se espera un único departamento con es_imagen = true; devuelve el primero si hubiera varios.
func (r *DepartamentoRepositoryPg) ObtenerDepartamentoImagen(ctx context.Context) (*domain.Departamento, error) {
	q := `SELECT id, nombre, es_imagen, creado_en FROM departamentos WHERE es_imagen = true LIMIT 1`
	var d domain.Departamento
	err := r.db.QueryRow(ctx, q).Scan(&d.ID, &d.Nombre, &d.EsImagen, &d.CreadoEn)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &d, nil
}
