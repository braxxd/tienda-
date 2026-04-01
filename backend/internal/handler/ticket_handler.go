// Package handler contiene los handlers HTTP que reciben servicios inyectados.
//
// Este archivo define los handlers de tickets (6.6).

package handler

import (
	"net/http"
	"strings"

	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/service"
)

// CrearTicketInput es el body de POST /tickets.
// departamentoSolicitanteId: obligatorio solo para administrador. Para solicitante se ignora y se usa
// siempre el departamento del usuario autenticado (no confiar en el cliente).
type CrearTicketInput struct {
	TipoSolicitud             domain.TipoSolicitud `json:"tipoSolicitud"`
	Descripcion               string               `json:"descripcion"`
	DepartamentoSolicitanteID string               `json:"departamentoSolicitanteId,omitempty"`
}

// CambiarEstadoInput es el body de PATCH /tickets/:id/estado.
type CambiarEstadoInput struct {
	Estado domain.EstadoTicket `json:"estado"`
}

// ReasignarInput es el body de PATCH /tickets/:id/reasignar.
type ReasignarInput struct {
	ResponsableID string `json:"responsableId"`
}

func (h *Handler) handleTickets(w http.ResponseWriter, r *http.Request) {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		ResponderError(w, errores.ErrCredencialesInvalidas)
		return
	}
	if r.URL.Path == "/tickets" {
		switch r.Method {
		case http.MethodGet:
			h.handleListarTickets(w, r, usuarioID)
			return
		case http.MethodPost:
			h.handleCrearTicket(w, r, usuarioID)
			return
		}
		_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
		return
	}
	if strings.HasPrefix(r.URL.Path, "/tickets/") {
		resto := strings.TrimPrefix(r.URL.Path, "/tickets/")
		partes := strings.SplitN(resto, "/", 2)
		ticketID := partes[0]
		if ticketID == "" {
			ResponderError(w, errores.ErrEntradaInvalida)
			return
		}
		if len(partes) == 1 {
			if r.Method == http.MethodGet {
				h.handleObtenerTicket(w, r, ticketID, usuarioID)
				return
			}
			_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
			return
		}
		subruta := partes[1]
		switch subruta {
		case "estado":
			if r.Method == http.MethodPatch {
				h.handleCambiarEstado(w, r, ticketID, usuarioID)
				return
			}
		case "reasignar":
			if r.Method == http.MethodPatch {
				h.handleReasignar(w, r, ticketID, usuarioID)
				return
			}
		case "mensajes":
			switch r.Method {
			case http.MethodGet:
				h.handleListarMensajes(w, r, ticketID, usuarioID)
				return
			case http.MethodPost:
				h.handleCrearMensaje(w, r, ticketID, usuarioID)
				return
			}
		case "adjuntos":
			if r.Method == http.MethodPost {
				h.handleSubirAdjuntoTicket(w, r, ticketID, usuarioID)
				return
			}
		}
		if strings.HasPrefix(subruta, "mensajes/") && strings.HasSuffix(subruta, "/adjuntos") {
			partesMensaje := strings.Split(subruta, "/")
			if len(partesMensaje) == 3 && partesMensaje[0] == "mensajes" && partesMensaje[2] == "adjuntos" {
				mensajeID := partesMensaje[1]
				if mensajeID != "" && r.Method == http.MethodPost {
					h.handleSubirAdjuntoMensaje(w, r, ticketID, mensajeID, usuarioID)
					return
				}
			}
		}
		_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
		return
	}
	http.NotFound(w, r)
}

func (h *Handler) handleListarTickets(w http.ResponseWriter, r *http.Request, usuarioID string) {
	q := r.URL.Query()
	estado := q.Get("estado")
	tipoSolicitud := q.Get("tipo_solicitud")
	departamentoID := q.Get("departamento_solicitante_id")
	usuarioCreadorID := q.Get("usuario_creador_id")
	responsableID := q.Get("responsable_id")
	if err := ValidarTicketFiltrosQuery(estado, tipoSolicitud, departamentoID, usuarioCreadorID, responsableID); err != nil {
		ResponderError(w, err)
		return
	}
	filtros := service.TicketFiltrosDesdeQuery(service.TicketFiltrosQuery{
		Estado:                    estado,
		TipoSolicitud:             tipoSolicitud,
		DepartamentoSolicitanteID: departamentoID,
		UsuarioCreadorID:          usuarioCreadorID,
		ResponsableID:             responsableID,
	})
	lista, err := h.svc.Ticket.Listar(r.Context(), usuarioID, filtros)
	if err != nil {
		ResponderError(w, err)
		return
	}
	_ = ResponderJSON(w, http.StatusOK, lista)
}

func (h *Handler) handleResumenTickets(w http.ResponseWriter, r *http.Request, usuarioID string) {
	resumen, err := h.svc.Ticket.ResumenHome(r.Context(), usuarioID)
	if err != nil {
		ResponderError(w, err)
		return
	}
	_ = ResponderJSON(w, http.StatusOK, resumen)
}

func (h *Handler) handleAltasPorDiaTickets(w http.ResponseWriter, r *http.Request, usuarioID string) {
	q := r.URL.Query()
	var desdeStr, hastaStr *string
	if s := strings.TrimSpace(q.Get("desde")); s != "" {
		desdeStr = &s
	}
	if s := strings.TrimSpace(q.Get("hasta")); s != "" {
		hastaStr = &s
	}
	gran := strings.TrimSpace(q.Get("granularidad"))
	resp, err := h.svc.Ticket.AltasPorDiaHome(r.Context(), usuarioID, desdeStr, hastaStr, gran)
	if err != nil {
		ResponderError(w, err)
		return
	}
	_ = ResponderJSON(w, http.StatusOK, resp)
}

func (h *Handler) handleCrearTicket(w http.ResponseWriter, r *http.Request, usuarioID string) {
	var input CrearTicketInput
	if err := ParsearJSON(r, &input); err != nil {
		ResponderError(w, err)
		return
	}
	creador, err := h.svc.Usuario.ObtenerPorID(r.Context(), usuarioID)
	if err != nil {
		ResponderError(w, err)
		return
	}
	if creador == nil || !creador.Activo {
		ResponderError(w, errores.ErrNoEncontrado)
		return
	}
	var departamentoSolicitanteID string
	if creador.Rol == domain.RolAdministrador {
		if err := ValidarCrearTicketInputAdministrador(input); err != nil {
			ResponderError(w, err)
			return
		}
		departamentoSolicitanteID = input.DepartamentoSolicitanteID
	} else {
		if err := ValidarCrearTicketInputSolicitante(input); err != nil {
			ResponderError(w, err)
			return
		}
		if creador.DepartamentoID == "" {
			ResponderError(w, ErrEntrada("el usuario no tiene departamento asignado; no se puede crear el ticket"))
			return
		}
		departamentoSolicitanteID = creador.DepartamentoID
	}
	ticket := &domain.Ticket{
		TipoSolicitud:             input.TipoSolicitud,
		Descripcion:               input.Descripcion,
		UsuarioCreadorID:          usuarioID,
		DepartamentoSolicitanteID: departamentoSolicitanteID,
	}
	if err := h.svc.Ticket.Crear(r.Context(), ticket); err != nil {
		ResponderError(w, err)
		return
	}
	registrarAuditoriaCrearTicket(h, r, usuarioID, ticket.ID)
	_ = ResponderJSON(w, http.StatusCreated, ticket)
}

func registrarAuditoriaCrearTicket(h *Handler, r *http.Request, usuarioID string, ticketID string) {
	detalles, _ := domain.MarshalDetalles(domain.DetallesCrearTicket{TicketID: ticketID})
	entidad := "ticket"
	_ = h.svc.Auditoria.Registrar(r.Context(), service.AuditoriaInput{
		TipoAccion: domain.TipoAccionCrearTicket,
		UsuarioID:  &usuarioID,
		Entidad:    &entidad,
		EntidadID:  &ticketID,
		Detalles:   detalles,
	})
}

// registrarAuditoriaReasignar registra tras Reasignar sin error: TipoAccionReasignar, entidad "ticket" + ticketID,
// detalles con ResponsableAnteriorID (nil si no había responsable; mismo valor que ticket.ResponsableID antes del cambio,
// devuelto por el servicio en la misma transacción) y ResponsableNuevoID; usuarioID = quien hace el PATCH (admin).
func registrarAuditoriaReasignar(
	h *Handler,
	r *http.Request,
	usuarioID string,
	ticketID string,
	responsableAnteriorID *string,
	responsableNuevoID string,
) {
	detalles, _ := domain.MarshalDetalles(domain.DetallesReasignar{
		ResponsableAnteriorID: responsableAnteriorID,
		ResponsableNuevoID:    responsableNuevoID,
		IP:                    h.ipCliente(r),
		UserAgent:             r.UserAgent(),
	})
	entidad := "ticket"
	_ = h.svc.Auditoria.Registrar(r.Context(), service.AuditoriaInput{
		TipoAccion: domain.TipoAccionReasignar,
		UsuarioID:  &usuarioID,
		Entidad:    &entidad,
		EntidadID:  &ticketID,
		Detalles:   detalles,
	})
}

func registrarAuditoriaCambiarEstado(
	h *Handler,
	r *http.Request,
	usuarioID string,
	ticketID string,
	estadoAnterior domain.EstadoTicket,
	estadoNuevo domain.EstadoTicket,
) {
	detalles, _ := domain.MarshalDetalles(domain.DetallesCambiarEstado{
		EstadoAnterior: string(estadoAnterior),
		EstadoNuevo:    string(estadoNuevo),
		IP:             h.ipCliente(r),
		UserAgent:      r.UserAgent(),
	})
	entidad := "ticket"
	_ = h.svc.Auditoria.Registrar(r.Context(), service.AuditoriaInput{
		TipoAccion: domain.TipoAccionCambiarEstado,
		UsuarioID:  &usuarioID,
		Entidad:    &entidad,
		EntidadID:  &ticketID,
		Detalles:   detalles,
	})
}

func (h *Handler) handleObtenerTicket(w http.ResponseWriter, r *http.Request, ticketID string, usuarioID string) {
	ticket, err := h.svc.Ticket.ObtenerPorID(r.Context(), ticketID, usuarioID)
	if err != nil {
		ResponderError(w, err)
		return
	}
	_ = ResponderJSON(w, http.StatusOK, ticket)
}

func (h *Handler) handleCambiarEstado(w http.ResponseWriter, r *http.Request, ticketID string, usuarioID string) {
	var input CambiarEstadoInput
	if err := ParsearJSON(r, &input); err != nil {
		ResponderError(w, err)
		return
	}
	if err := ValidarCambiarEstadoInput(input); err != nil {
		ResponderError(w, err)
		return
	}
	// Auditoría solo si el cambio se persistió (CambiarEstado sin error). Cualquier 4xx/5xx antes no registra fila.
	estadoAnterior, err := h.svc.Ticket.CambiarEstado(r.Context(), ticketID, input.Estado, usuarioID)
	if err != nil {
		ResponderError(w, err)
		return
	}
	registrarAuditoriaCambiarEstado(h, r, usuarioID, ticketID, estadoAnterior, input.Estado)
	_ = ResponderJSON(w, http.StatusOK, map[string]string{"estado": string(input.Estado)})
}

func (h *Handler) handleReasignar(w http.ResponseWriter, r *http.Request, ticketID string, usuarioID string) {
	var input ReasignarInput
	if err := ParsearJSON(r, &input); err != nil {
		ResponderError(w, err)
		return
	}
	if err := ValidarReasignarInput(input); err != nil {
		ResponderError(w, err)
		return
	}
	// Tras éxito: auditoría con responsable anterior (opcional) + input.ResponsableID; sin error previo no hay fila.
	responsableAnteriorID, err := h.svc.Ticket.Reasignar(r.Context(), ticketID, input.ResponsableID, usuarioID)
	if err != nil {
		ResponderError(w, err)
		return
	}
	registrarAuditoriaReasignar(h, r, usuarioID, ticketID, responsableAnteriorID, input.ResponsableID)
	_ = ResponderJSON(w, http.StatusOK, map[string]string{"responsableId": input.ResponsableID})
}
