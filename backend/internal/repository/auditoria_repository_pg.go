package repository

import (
	"context"
	"strconv"
	"strings"

	"sistema-tickets/backend/internal/database"
	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"

	"github.com/jackc/pgx/v5"
)

const columnasAuditoria = `id, usuario_id, tipo_accion, entidad, entidad_id, detalles, creado_en`

// AuditoriaRepositoryPg implementa AuditoriaRepository usando PostgreSQL.
type AuditoriaRepositoryPg struct {
	db database.Querier
}

// NewAuditoriaRepository crea un repositorio de auditoría con el querier dado (pool o tx).
func NewAuditoriaRepository(db database.Querier) *AuditoriaRepositoryPg {
	return &AuditoriaRepositoryPg{db: db}
}

// Registrar inserta un registro de auditoría (tipo_accion, usuario_id, entidad, detalles con IP, etc.).
func (r *AuditoriaRepositoryPg) Registrar(ctx context.Context, a *domain.Auditoria) error {
	q := `INSERT INTO auditoria (usuario_id, tipo_accion, entidad, entidad_id, detalles)
		  VALUES ($1, $2, $3, $4, $5)
		  RETURNING id, creado_en`
	return r.db.QueryRow(ctx, q, a.UsuarioID, a.TipoAccion, a.Entidad, a.EntidadID, a.Detalles).Scan(&a.ID, &a.CreadoEn)
}

func armarCondicionesAuditoria(filtros *AuditoriaFiltros) (whereSQL string, args []interface{}) {
	if filtros == nil {
		return "", nil
	}
	var conds []string
	pos := 1
	if filtros.UsuarioID != nil {
		conds = append(conds, "usuario_id = $"+strconv.Itoa(pos))
		args = append(args, *filtros.UsuarioID)
		pos++
	}
	if filtros.TipoAccion != nil {
		conds = append(conds, "tipo_accion = $"+strconv.Itoa(pos))
		args = append(args, *filtros.TipoAccion)
		pos++
	}
	if filtros.Entidad != nil {
		conds = append(conds, "entidad = $"+strconv.Itoa(pos))
		args = append(args, *filtros.Entidad)
		pos++
	}
	if filtros.EntidadID != nil {
		conds = append(conds, "entidad_id = $"+strconv.Itoa(pos))
		args = append(args, *filtros.EntidadID)
		pos++
	}
	if filtros.FechaDesde != nil {
		conds = append(conds, "creado_en >= $"+strconv.Itoa(pos))
		args = append(args, *filtros.FechaDesde)
		pos++
	}
	if filtros.FechaHasta != nil {
		conds = append(conds, "creado_en <= $"+strconv.Itoa(pos))
		args = append(args, *filtros.FechaHasta)
		pos++
	}
	if len(conds) == 0 {
		return "", args
	}
	return strings.Join(conds, " AND "), args
}

func resolverPaginacionAuditoria(filtros *AuditoriaFiltros) (limite int, offset int, err error) {
	limite = AuditoriaLimitePredeterminado
	offset = 0
	if filtros == nil {
		return limite, offset, nil
	}
	if filtros.Desplazamiento != nil {
		if *filtros.Desplazamiento < 0 {
			return 0, 0, errores.ErrEntradaInvalida
		}
		offset = *filtros.Desplazamiento
	}
	if filtros.Limite != nil {
		if *filtros.Limite < 1 {
			return 0, 0, errores.ErrEntradaInvalida
		}
		if *filtros.Limite > AuditoriaLimiteMaximo {
			limite = AuditoriaLimiteMaximo
			return limite, offset, nil
		}
		limite = *filtros.Limite
	}
	return limite, offset, nil
}

// Listar devuelve registros de auditoría con filtros opcionales (usuario, tipo, entidad, entidad_id, fechas) y paginación obligatoria.
func (r *AuditoriaRepositoryPg) Listar(ctx context.Context, filtros *AuditoriaFiltros) ([]domain.Auditoria, error) {
	whereSQL, args := armarCondicionesAuditoria(filtros)
	limite, offset, err := resolverPaginacionAuditoria(filtros)
	if err != nil {
		return nil, err
	}
	pos := len(args) + 1
	q := `SELECT ` + columnasAuditoria + ` FROM auditoria`
	if whereSQL != "" {
		q += " WHERE " + whereSQL
	}
	q += " ORDER BY creado_en DESC LIMIT $" + strconv.Itoa(pos) + " OFFSET $" + strconv.Itoa(pos+1)
	args = append(args, limite, offset)
	rows, err := r.db.Query(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return r.scanAuditorias(rows)
}

// Contar cuenta filas que cumplen el mismo filtro que Listar (sin LIMIT/OFFSET).
func (r *AuditoriaRepositoryPg) Contar(ctx context.Context, filtros *AuditoriaFiltros) (int64, error) {
	whereSQL, args := armarCondicionesAuditoria(filtros)
	q := `SELECT COUNT(*) FROM auditoria`
	if whereSQL != "" {
		q += " WHERE " + whereSQL
	}
	var n int64
	err := r.db.QueryRow(ctx, q, args...).Scan(&n)
	if err != nil {
		return 0, err
	}
	return n, nil
}

func (r *AuditoriaRepositoryPg) scanAuditorias(rows pgx.Rows) ([]domain.Auditoria, error) {
	var list []domain.Auditoria
	for rows.Next() {
		var a domain.Auditoria
		if err := rows.Scan(&a.ID, &a.UsuarioID, &a.TipoAccion, &a.Entidad, &a.EntidadID, &a.Detalles, &a.CreadoEn); err != nil {
			return nil, err
		}
		list = append(list, a)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return list, nil
}
