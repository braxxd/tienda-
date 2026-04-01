// Package handler contiene los handlers HTTP que reciben servicios inyectados.
//
// Este archivo define los handlers de usuarios (6.4). Solo administradores.

package handler

import (
	"net/http"
	"strings"

	"sistema-tickets/backend/internal/domain"
	"sistema-tickets/backend/internal/errores"
	"sistema-tickets/backend/internal/service"
)

// CrearUsuarioInput es el body de POST /usuarios.
// Contraseña o Password: uno obligatorio (mismo valor si se envían ambos). Nunca se devuelven en la respuesta.
type CrearUsuarioInput struct {
	Nombre         string            `json:"nombre"`
	Email          string            `json:"email"`
	DepartamentoID string            `json:"departamentoId"`
	Rol            domain.RolUsuario `json:"rol"`
	Activo         bool              `json:"activo"`
	Contraseña     string            `json:"contraseña"`
	Password       string            `json:"password"`
}

// ActualizarUsuarioInput es el body de PUT /usuarios/:id.
// NuevaContraseña / Password: opcionales; si se envían, sustituyen el hash (mismo valor si van ambos).
type ActualizarUsuarioInput struct {
	Nombre            string            `json:"nombre"`
	Email             string            `json:"email"`
	DepartamentoID    string            `json:"departamentoId"`
	Rol               domain.RolUsuario `json:"rol"`
	Activo            bool              `json:"activo"`
	NuevaContraseña   *string           `json:"nuevaContraseña,omitempty"`
	Password          *string           `json:"password,omitempty"`
}

func (h *Handler) handleUsuarios(w http.ResponseWriter, r *http.Request) {
	if err := verificarAdmin(h, r); err != nil {
		ResponderError(w, err)
		return
	}
	if r.URL.Path == "/usuarios" {
		switch r.Method {
		case http.MethodGet:
			h.handleListarUsuarios(w, r)
			return
		case http.MethodPost:
			h.handleCrearUsuario(w, r)
			return
		}
		_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
		return
	}
	if strings.HasPrefix(r.URL.Path, "/usuarios/") {
		usuarioID := strings.TrimPrefix(r.URL.Path, "/usuarios/")
		if usuarioID == "" {
			ResponderError(w, errores.ErrEntradaInvalida)
			return
		}
		switch r.Method {
		case http.MethodGet:
			h.handleObtenerUsuario(w, r, usuarioID)
			return
		case http.MethodPut:
			h.handleActualizarUsuario(w, r, usuarioID)
			return
		}
		_ = ResponderJSON(w, http.StatusMethodNotAllowed, ErrorResponse{Error: "método no permitido", Codigo: http.StatusMethodNotAllowed})
		return
	}
	http.NotFound(w, r)
}

// verificarAdmin comprueba que el usuario autenticado sea administrador (Fase 9).
// Usa RolDesdeContext para evitar consulta a BD cuando el rol está en el contexto.
func verificarAdmin(h *Handler, r *http.Request) error {
	usuarioID, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		return errores.ErrCredencialesInvalidas
	}
	rol, ok := RolDesdeContext(r.Context())
	if ok {
		if rol == string(domain.RolAdministrador) {
			return nil
		}
		return errores.ErrNoAutorizado
	}
	u, err := h.svc.Usuario.ObtenerPorID(r.Context(), usuarioID)
	if err != nil {
		return err
	}
	if u == nil {
		return errores.ErrNoEncontrado
	}
	if u.Rol != domain.RolAdministrador {
		return errores.ErrNoAutorizado
	}
	return nil
}

// verificarSolicitanteOAdmin comprueba que el usuario sea solicitante o administrador (Fase 9).
// Para crear tickets: solo solicitante o admin.
func verificarSolicitanteOAdmin(h *Handler, r *http.Request) error {
	_, ok := UsuarioIDDesdeContext(r.Context())
	if !ok {
		return errores.ErrCredencialesInvalidas
	}
	rol, ok := RolDesdeContext(r.Context())
	if ok {
		if rol == string(domain.RolAdministrador) || rol == string(domain.RolSolicitante) {
			return nil
		}
		return errores.ErrNoAutorizado
	}
	return errores.ErrCredencialesInvalidas
}

func (h *Handler) handleListarUsuarios(w http.ResponseWriter, r *http.Request) {
	if err := verificarAdmin(h, r); err != nil {
		ResponderError(w, err)
		return
	}
	lista, err := h.svc.Usuario.Listar(r.Context())
	if err != nil {
		ResponderError(w, err)
		return
	}
	sinHash := make([]domain.Usuario, len(lista))
	for i := range lista {
		sinHash[i] = usuarioRespuestaSinHash(&lista[i])
	}
	_ = ResponderJSON(w, http.StatusOK, sinHash)
}

func (h *Handler) handleObtenerUsuario(w http.ResponseWriter, r *http.Request, usuarioID string) {
	u, err := h.svc.Usuario.ObtenerPorID(r.Context(), usuarioID)
	if err != nil {
		ResponderError(w, err)
		return
	}
	if u == nil {
		ResponderError(w, errores.ErrNoEncontrado)
		return
	}
	resp := usuarioRespuestaSinHash(u)
	_ = ResponderJSON(w, http.StatusOK, resp)
}

func (h *Handler) handleCrearUsuario(w http.ResponseWriter, r *http.Request) {
	if err := verificarAdmin(h, r); err != nil {
		ResponderError(w, err)
		return
	}
	var input CrearUsuarioInput
	if err := ParsearJSON(r, &input); err != nil {
		ResponderError(w, err)
		return
	}
	plain, err := ValidarCrearUsuarioInput(input)
	if err != nil {
		ResponderError(w, err)
		return
	}
	hash, err := h.svc.Usuario.HashContraseña(plain)
	if err != nil {
		ResponderError(w, err)
		return
	}
	usuario := &domain.Usuario{
		Nombre:         input.Nombre,
		Email:          input.Email,
		DepartamentoID: input.DepartamentoID,
		Rol:            input.Rol,
		Activo:         input.Activo,
		PasswordHash:   hash,
	}
	if err := h.svc.Usuario.Crear(r.Context(), usuario); err != nil {
		ResponderError(w, err)
		return
	}
	registrarAuditoriaAltaUsuario(h, r, usuario)
	resp := usuarioRespuestaSinHash(usuario)
	_ = ResponderJSON(w, http.StatusCreated, resp)
}

func registrarAuditoriaAltaUsuario(h *Handler, r *http.Request, usuario *domain.Usuario) {
	adminID, _ := UsuarioIDDesdeContext(r.Context())
	detalles, _ := domain.MarshalDetalles(domain.DetallesAltaUsuario{
		Email: usuario.Email,
		Rol:   usuario.Rol,
	})
	entidad := "usuario"
	_ = h.svc.Auditoria.Registrar(r.Context(), service.AuditoriaInput{
		TipoAccion: domain.TipoAccionAltaUsuario,
		UsuarioID:  &adminID,
		Entidad:    &entidad,
		EntidadID:  &usuario.ID,
		Detalles:   detalles,
	})
}

func (h *Handler) handleActualizarUsuario(w http.ResponseWriter, r *http.Request, usuarioID string) {
	var input ActualizarUsuarioInput
	if err := ParsearJSON(r, &input); err != nil {
		ResponderError(w, err)
		return
	}
	nuevaPlana, cambiarHash, err := ValidarActualizarUsuarioInput(input)
	if err != nil {
		ResponderError(w, err)
		return
	}
	usuario := &domain.Usuario{
		ID:             usuarioID,
		Nombre:         input.Nombre,
		Email:          input.Email,
		DepartamentoID: input.DepartamentoID,
		Rol:            input.Rol,
		Activo:         input.Activo,
	}
	if cambiarHash {
		hash, err := h.svc.Usuario.HashContraseña(nuevaPlana)
		if err != nil {
			ResponderError(w, err)
			return
		}
		usuario.PasswordHash = hash
	}
	if err := h.svc.Usuario.Actualizar(r.Context(), usuario); err != nil {
		ResponderError(w, err)
		return
	}
	registrarAuditoriaActualizarUsuario(h, r, usuario)
	u, err := h.svc.Usuario.ObtenerPorID(r.Context(), usuarioID)
	if err != nil {
		ResponderError(w, err)
		return
	}
	if u == nil {
		ResponderError(w, errores.ErrNoEncontrado)
		return
	}
	resp := usuarioRespuestaSinHash(u)
	_ = ResponderJSON(w, http.StatusOK, resp)
}

func registrarAuditoriaActualizarUsuario(h *Handler, r *http.Request, usuario *domain.Usuario) {
	adminID, _ := UsuarioIDDesdeContext(r.Context())
	detalles, _ := domain.MarshalDetalles(domain.DetallesActualizarUsuario{
		Email:  &usuario.Email,
		Rol:    &usuario.Rol,
		Nombre: &usuario.Nombre,
	})
	entidad := "usuario"
	_ = h.svc.Auditoria.Registrar(r.Context(), service.AuditoriaInput{
		TipoAccion: domain.TipoAccionActualizarUsuario,
		UsuarioID:  &adminID,
		Entidad:    &entidad,
		EntidadID:  &usuario.ID,
		Detalles:   detalles,
	})
}
