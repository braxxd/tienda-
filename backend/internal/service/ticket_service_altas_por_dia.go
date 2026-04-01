package service

import (
	"context"
	"time"

	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/repository"
)

const maxDiasAltasPorDiaInclusive = 31

// AltasPorDiaHome devuelve la serie diaria de tickets creados (mismo alcance que Listar sin filtros).
func (s *TicketServiceImpl) AltasPorDiaHome(ctx context.Context, usuarioID string, desdeStr, hastaStr *string, granularidad string) (domain.TicketAltasPorDiaResponse, error) {
	if granularidad != "" && granularidad != "dia" {
		return domain.TicketAltasPorDiaResponse{}, errores.ErrEntradaInvalida
	}
	desdeDia, hastaDia, err := resolverRangoFechasAltasPorDia(desdeStr, hastaStr)
	if err != nil {
		return domain.TicketAltasPorDiaResponse{}, err
	}
	hastaExcl := desdeDia.AddDate(0, 0, diasInclusivosEntreUTC(desdeDia, hastaDia))
	usuario, err := s.repos.Usuario.ObtenerPorID(ctx, usuarioID)
	if err != nil {
		return domain.TicketAltasPorDiaResponse{}, err
	}
	if usuario == nil || !usuario.Activo {
		return domain.TicketAltasPorDiaResponse{}, errores.ErrNoEncontrado
	}
	var sparse []repository.DiaCantidad
	switch usuario.Rol {
	case domain.RolSolicitante:
		sparse, err = s.repos.Ticket.ContarAltasPorDiaPorCreador(ctx, usuarioID, desdeDia, hastaExcl)
	case domain.RolImagen:
		deptImagen, errDept := s.repos.Departamento.ObtenerDepartamentoImagen(ctx)
		if errDept != nil {
			return domain.TicketAltasPorDiaResponse{}, errDept
		}
		if deptImagen == nil {
			sparse = []repository.DiaCantidad{}
			err = nil
			break
		}
		if usuario.DepartamentoID != deptImagen.ID {
			return domain.TicketAltasPorDiaResponse{}, errores.ErrNoAutorizado
		}
		sparse, err = s.repos.Ticket.ContarAltasPorDiaDepartamentoImagen(ctx, deptImagen.ID, desdeDia, hastaExcl)
	case domain.RolAdministrador:
		sparse, err = s.repos.Ticket.ContarAltasPorDiaTodos(ctx, desdeDia, hastaExcl)
	default:
		return domain.TicketAltasPorDiaResponse{}, errores.ErrEntradaInvalida
	}
	if err != nil {
		return domain.TicketAltasPorDiaResponse{}, err
	}
	counts := map[string]int{}
	for _, row := range sparse {
		key := row.Dia.UTC().Format("2006-01-02")
		counts[key] = row.Cantidad
	}
	var serie []domain.TicketAltasPorDiaPunto
	for d := desdeDia; d.Before(hastaExcl); d = d.AddDate(0, 0, 1) {
		key := d.Format("2006-01-02")
		n := counts[key]
		serie = append(serie, domain.TicketAltasPorDiaPunto{Fecha: key, Cantidad: n})
	}
	return domain.TicketAltasPorDiaResponse{
		Serie: serie,
		Meta: domain.TicketAltasPorDiaMeta{
			ZonaHoraria:  "UTC",
			Granularidad: "dia",
			Desde:        desdeDia.Format("2006-01-02"),
			Hasta:        hastaDia.Format("2006-01-02"),
		},
	}, nil
}

func resolverRangoFechasAltasPorDia(desdeStr, hastaStr *string) (desde time.Time, hasta time.Time, err error) {
	if desdeStr == nil && hastaStr == nil {
		now := time.Now().UTC()
		hasta = time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
		desde = hasta.AddDate(0, 0, -6)
		return desde, hasta, nil
	}
	if desdeStr == nil || hastaStr == nil {
		return time.Time{}, time.Time{}, errores.ErrEntradaInvalida
	}
	desde, err = time.ParseInLocation("2006-01-02", *desdeStr, time.UTC)
	if err != nil {
		return time.Time{}, time.Time{}, errores.ErrEntradaInvalida
	}
	hasta, err = time.ParseInLocation("2006-01-02", *hastaStr, time.UTC)
	if err != nil {
		return time.Time{}, time.Time{}, errores.ErrEntradaInvalida
	}
	if hasta.Before(desde) {
		return time.Time{}, time.Time{}, errores.ErrEntradaInvalida
	}
	if diasInclusivosEntreUTC(desde, hasta) > maxDiasAltasPorDiaInclusive {
		return time.Time{}, time.Time{}, errores.ErrEntradaInvalida
	}
	return desde, hasta, nil
}

func diasInclusivosEntreUTC(desde, hasta time.Time) int {
	d0 := time.Date(desde.Year(), desde.Month(), desde.Day(), 0, 0, 0, 0, time.UTC)
	d1 := time.Date(hasta.Year(), hasta.Month(), hasta.Day(), 0, 0, 0, 0, time.UTC)
	return int(d1.Sub(d0).Hours()/24) + 1
}
