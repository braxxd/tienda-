// Handlers del log de auditoría (solo administrador).

package handler

import (
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/repository"
)

// tiposAccionAuditoriaValidos son los valores permitidos en query tipo_accion (deben coincidir con domain y lo registrado en BD).
var tiposAccionAuditoriaValidos = map[string]struct{}{
	domain.TipoAccionLogin:             {},
	domain.TipoAccionLoginFallido:      {},
	domain.TipoAccionLogout:            {},
	domain.TipoAccionAltaUsuario:       {},
	domain.TipoAccionActualizarUsuario: {},
	domain.TipoAccionDesactivarUsuario: {},
	domain.TipoAccionCrearTicket:       {},
	domain.TipoAccionCambiarEstado:     {},
	domain.TipoAccionReasignar:         {},
	domain.TipoAccionCrearMensaje:      {},
}

// listarAuditoriaResponse es el cuerpo JSON de GET /api/auditoria.
type listarAuditoriaResponse struct {
	Items  []domain.Auditoria `json:"items"`
	Total  int64              `json:"total"`
	Limit  int                `json:"limit"`
	Offset int                `json:"offset"`
}

func (h *Handler) handleListarAuditoria(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
		return
	}
	if err := verificarAdmin(h, r); err != nil {
		ResponderError(w, err)
		return
	}
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	filtros, limiteResp, offsetResp, err := armarFiltrosListarAuditoria(r.URL.Query())
	if err != nil {
		ResponderError(w, err)
		return
	}
	items, err := h.svc.Auditoria.Listar(r.Context(), usuarioID, filtros)
	if err != nil {
		ResponderError(w, err)
		return
	}
	total, err := h.svc.Auditoria.Contar(r.Context(), usuarioID, filtros)
	if err != nil {
		ResponderError(w, err)
		return
	}
	_ = ResponderJSON(w, http.StatusOK, listarAuditoriaResponse{
		Items:  items,
		Total:  total,
		Limit:  limiteResp,
		Offset: offsetResp,
	})
}

func armarFiltrosListarAuditoria(q url.Values) (*repository.AuditoriaFiltros, int, int, error) {
	f := &repository.AuditoriaFiltros{}
	tienePage := strings.TrimSpace(q.Get("page")) != "" || strings.TrimSpace(q.Get("page_size")) != ""
	tieneLimitOffset := strings.TrimSpace(q.Get("limit")) != "" || strings.TrimSpace(q.Get("offset")) != ""
	if tienePage && tieneLimitOffset {
		return nil, 0, 0, ErrEntrada("no combine page o page_size con limit u offset")
	}
	limiteEfectivo := repository.AuditoriaLimitePredeterminado
	offsetEfectivo := 0
	if tienePage {
		page := 1
		if s := strings.TrimSpace(q.Get("page")); s != "" {
			n, err := strconv.Atoi(s)
			if err != nil || n < 1 {
				return nil, 0, 0, ErrEntrada("page debe ser un entero mayor o igual a 1")
			}
			page = n
		}
		ps := repository.AuditoriaLimitePredeterminado
		if s := strings.TrimSpace(q.Get("page_size")); s != "" {
			n, err := strconv.Atoi(s)
			if err != nil || n < 1 {
				return nil, 0, 0, ErrEntrada("page_size debe ser un entero entre 1 y " + strconv.Itoa(repository.AuditoriaLimiteMaximo))
			}
			if n > repository.AuditoriaLimiteMaximo {
				n = repository.AuditoriaLimiteMaximo
			}
			ps = n
		}
		limiteEfectivo = ps
		offsetEfectivo = (page - 1) * ps
		f.Limite = &limiteEfectivo
		des := offsetEfectivo
		f.Desplazamiento = &des
	} else {
		if s := strings.TrimSpace(q.Get("limit")); s != "" {
			n, err := strconv.Atoi(s)
			if err != nil || n < 1 {
				return nil, 0, 0, ErrEntrada("limit debe ser un entero entre 1 y " + strconv.Itoa(repository.AuditoriaLimiteMaximo))
			}
			if n > repository.AuditoriaLimiteMaximo {
				n = repository.AuditoriaLimiteMaximo
			}
			limiteEfectivo = n
			f.Limite = &limiteEfectivo
		}
		if s := strings.TrimSpace(q.Get("offset")); s != "" {
			n, err := strconv.Atoi(s)
			if err != nil || n < 0 {
				return nil, 0, 0, ErrEntrada("offset debe ser un entero mayor o igual a 0")
			}
			offsetEfectivo = n
			f.Desplazamiento = &offsetEfectivo
		}
	}
	if s := strings.TrimSpace(q.Get("usuario_id")); s != "" {
		if err := ValidarUUID(s, "usuario_id"); err != nil {
			return nil, 0, 0, err
		}
		f.UsuarioID = &s
	}
	if s := strings.TrimSpace(q.Get("tipo_accion")); s != "" {
		if _, ok := tiposAccionAuditoriaValidos[s]; !ok {
			return nil, 0, 0, ErrEntrada("tipo_accion no es un valor conocido")
		}
		f.TipoAccion = &s
	}
	if s := strings.TrimSpace(q.Get("entidad")); s != "" {
		f.Entidad = &s
	}
	if s := strings.TrimSpace(q.Get("entidad_id")); s != "" {
		f.EntidadID = &s
	}
	if s := strings.TrimSpace(q.Get("fecha_desde")); s != "" {
		t, err := parseFechaAuditoriaDesde(s)
		if err != nil {
			return nil, 0, 0, err
		}
		f.FechaDesde = &t
	}
	if s := strings.TrimSpace(q.Get("fecha_hasta")); s != "" {
		t, err := parseFechaAuditoriaHasta(s)
		if err != nil {
			return nil, 0, 0, err
		}
		f.FechaHasta = &t
	}
	if f.FechaDesde != nil && f.FechaHasta != nil && f.FechaDesde.After(*f.FechaHasta) {
		return nil, 0, 0, ErrEntrada("fecha_desde no puede ser posterior a fecha_hasta")
	}
	return f, limiteEfectivo, offsetEfectivo, nil
}

func parseFechaAuditoriaDesde(s string) (time.Time, error) {
	s = strings.TrimSpace(s)
	if t, err := time.Parse(time.RFC3339, s); err == nil {
		return t.UTC(), nil
	}
	t, err := time.ParseInLocation("2006-01-02", s, time.UTC)
	if err != nil {
		return time.Time{}, ErrEntrada("fecha_desde inválida: use RFC3339 o fecha YYYY-MM-DD")
	}
	return t, nil
}

func parseFechaAuditoriaHasta(s string) (time.Time, error) {
	s = strings.TrimSpace(s)
	if t, err := time.Parse(time.RFC3339, s); err == nil {
		return t.UTC(), nil
	}
	t, err := time.ParseInLocation("2006-01-02", s, time.UTC)
	if err != nil {
		return time.Time{}, ErrEntrada("fecha_hasta inválida: use RFC3339 o fecha YYYY-MM-DD")
	}
	return time.Date(t.Year(), t.Month(), t.Day(), 23, 59, 59, 999999999, time.UTC), nil
}
