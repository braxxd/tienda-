# Auditoría — Uso desde handlers (5.10.5)

Este documento describe cómo invocar `AuditoriaService.Registrar` desde los handlers HTTP para registrar eventos de auditoría.

## Inyección del servicio

El handler debe recibir `AuditoriaService` inyectado (junto con otros servicios). Ejemplo:

```go
type Handler struct {
    auditoriaService service.AuditoriaService
    // ...
}
```

## 1. Tras login exitoso

Después de validar credenciales y generar el token, registrar el evento:

```go
func (h *Handler) handleLogin(w http.ResponseWriter, r *http.Request) {
    // ... validar credenciales, obtener usuario ...
    
    detalles, _ := domain.MarshalDetalles(domain.DetallesLogin{
        IP:        h.ipCliente(r),
        UserAgent: r.UserAgent(),
    })
    usuarioID := usuario.ID
    _ = h.auditoriaService.Registrar(r.Context(), service.AuditoriaInput{
        TipoAccion: domain.TipoAccionLogin,
        UsuarioID:  &usuarioID,
        Detalles:   detalles,
    })
    
    // ... devolver token ...
}
```

## 2. Tras login fallido

Cuando las credenciales son incorrectas, no hay usuario autenticado (UsuarioID nil):

```go
func (h *Handler) handleLogin(w http.ResponseWriter, r *http.Request) {
    // ... validar credenciales ...
    if !credencialesValidas {
        detalles, _ := domain.MarshalDetalles(domain.DetallesLogin{
            IP:        h.ipCliente(r),
            UserAgent: r.UserAgent(),
        })
        _ = h.auditoriaService.Registrar(r.Context(), service.AuditoriaInput{
            TipoAccion: domain.TipoAccionLoginFallido,
            UsuarioID:  nil, // no hay usuario
            Detalles:   detalles,
        })
        http.Error(w, "credenciales inválidas", http.StatusUnauthorized)
        return
    }
    // ...
}
```

## 3. Tras logout

Al invalidar el refresh token o cerrar sesión:

```go
func (h *Handler) handleLogout(w http.ResponseWriter, r *http.Request) {
    usuarioID := obtenerUsuarioIDDesdeJWT(r) // o desde sesión
    
    detalles, _ := domain.MarshalDetalles(domain.DetallesLogout{
        IP: h.ipCliente(r),
    })
    _ = h.auditoriaService.Registrar(r.Context(), service.AuditoriaInput{
        TipoAccion: domain.TipoAccionLogout,
        UsuarioID:  &usuarioID,
        Detalles:   detalles,
    })
    
    // ... invalidar token ...
}
```

## 4. Tras alta de usuario

Cuando el administrador crea un usuario:

```go
func (h *Handler) handleAltaUsuario(w http.ResponseWriter, r *http.Request) {
    adminID := obtenerUsuarioIDDesdeJWT(r)
    // ... parsear body, crear usuario ...
    
    detalles, _ := domain.MarshalDetalles(domain.DetallesAltaUsuario{
        Email: usuario.Email,
        Rol:   usuario.Rol,
    })
    entidad := "usuario"
    nuevoUsuarioID := usuario.ID
    _ = h.auditoriaService.Registrar(r.Context(), service.AuditoriaInput{
        TipoAccion: domain.TipoAccionAltaUsuario,
        UsuarioID:  &adminID,
        Entidad:    &entidad,
        EntidadID:  &nuevoUsuarioID,
        Detalles:   detalles,
    })
    
    // ... responder 201 ...
}
```

## 5. Tras actualizar usuario

Cuando el administrador modifica un usuario:

```go
func (h *Handler) handleActualizarUsuario(w http.ResponseWriter, r *http.Request) {
    adminID := obtenerUsuarioIDDesdeJWT(r)
    // ... parsear body, actualizar usuario ...
    
    detalles, _ := domain.MarshalDetalles(domain.DetallesActualizarUsuario{
        Email:  &input.Email,
        Rol:    &input.Rol,
        Nombre: &input.Nombre,
    })
    entidad := "usuario"
    _ = h.auditoriaService.Registrar(r.Context(), service.AuditoriaInput{
        TipoAccion: domain.TipoAccionActualizarUsuario,
        UsuarioID:  &adminID,
        Entidad:    &entidad,
        EntidadID:  &usuarioID,
        Detalles:   detalles,
    })
    
    // ... responder 200 ...
}
```

## 6. Opcional: tras crear ticket

```go
func (h *Handler) handleCrearTicket(w http.ResponseWriter, r *http.Request) {
    // ... TicketService.Crear devuelve ticket ...
    
    detalles, _ := domain.MarshalDetalles(domain.DetallesCrearTicket{
        TicketID: ticket.ID,
    })
    entidad := "ticket"
    _ = h.auditoriaService.Registrar(r.Context(), service.AuditoriaInput{
        TipoAccion: domain.TipoAccionCrearTicket,
        UsuarioID:  &usuarioID,
        Entidad:    &entidad,
        EntidadID:  &ticket.ID,
        Detalles:   detalles,
    })
}
```

## 7. Tras cambiar estado (implementado)

`TicketService.CambiarEstado` devuelve `(estadoAnterior, err)`: el estado anterior se lee **dentro de la misma transacción** que aplica el cambio (opción B), sin prefetch en el handler ni carrera típica de doble lectura.

Tras `err == nil`, el handler llama a `registrarAuditoriaCambiarEstado` (`ticket_handler.go`): `TipoAccionCambiarEstado`, usuario del PATCH, entidad `ticket` + `ticketID`, detalles con `estado_anterior` / `estado_nuevo`, e `ip` / `user_agent` (misma convención que login, vía `h.ipCliente(r)` y `r.UserAgent()`; IP según `TRUST_PROXY_HEADERS`, ver `internal/netip` y `docs/fase4-login-rate-limit.md`).

**No registrar si la petición falla (4xx/5xx) antes de persistir:** `registrarAuditoriaCambiarEstado` solo se ejecuta después de `CambiarEstado` sin error.

**Pruebas de integración:** con `TEST_DATABASE_URL` y `-tags=integration`, `handler.TestCambiarEstado_Auditoria_Integracion` comprueba: transición inválida y 403 → mismo conteo en `auditoria`; cambio válido → +1 fila con `tipo_accion = cambiar_estado` y `entidad_id = ticket`.

```go
estadoAnterior, err := h.svc.Ticket.CambiarEstado(ctx, ticketID, estadoNuevo, usuarioID)
if err != nil { /* ... */ }
registrarAuditoriaCambiarEstado(h, r, usuarioID, ticketID, estadoAnterior, estadoNuevo)
```

## 8. Tras reasignar (implementado)

`TicketService.Reasignar` devuelve `(responsableAnteriorID *string, err)`: puntero **nil** si el ticket no tenía responsable; si no, copia del UUID leído en la misma transacción que aplica la reasignación (criterio opción B, como `CambiarEstado`).

Tras `err == nil`, `registrarAuditoriaReasignar` (`ticket_handler.go`) registra `TipoAccionReasignar`, usuario administrador que hace el PATCH, entidad `ticket`, detalles con `responsable_anterior_id` (omitempty si era NULL), `responsable_nuevo_id`, `ip` y `user_agent`.

## 9. Tras crear mensaje (implementado)

Tras `Mensaje.Crear` sin error, `registrarAuditoriaCrearMensaje` (`mensaje_handler.go`) registra:

- `TipoAccion`: `crear_mensaje`
- `UsuarioID`: quien escribe el mensaje
- **Convención:** `entidad` = `"mensaje"`, `entidad_id` = ID del mensaje (trazabilidad directa); el `ticket_id` va en `detalles`.
- `DetallesCrearMensaje`: `ticket_id`, `mensaje_id`, `longitud_contenido` (número de **runas** UTF-8, sin guardar el texto), opcionalmente `ip` y `user_agent`.

## Utilidad: IP del cliente

La IP se obtiene con `(*Handler).ipCliente`, que delega en `netip.ClientIP(r, trustedProxyHeaders)` (`Handler.trustedProxyHeaders` viene de `TRUST_PROXY_HEADERS` en arranque). Sin `TRUST_PROXY_HEADERS=true`, solo se usa `RemoteAddr` para evitar cabeceras falsificadas; con proxy de confianza, `X-Real-IP` o el primer salto válido de `X-Forwarded-For`. Ver `internal/netip/clientip.go` y `docs/fase4-login-rate-limit.md`.

## 10. Listar log de auditoría (solo admin)

El endpoint GET /auditoria (o similar) debe ir tras **RequireAuth** y puede usar **verificarAdmin** antes de llamar al servicio. `AuditoriaService.Listar` / `Contar` aplican la misma regla que `verificarAdmin` (rol desde JWT vía `internal/authctx` sin BD si hay rol en contexto) y exigen que `usuarioID` coincida con el del contexto.

**Paginación:** `repository.AuditoriaFiltros` incluye `Limite` y `Desplazamiento` (punteros a `int`). Si `Limite` es `nil`, se usa `repository.AuditoriaLimitePredeterminado` (50). El máximo efectivo es `repository.AuditoriaLimiteMaximo` (100). `Desplazamiento` `nil` = 0. Valores inválidos (`limite < 1`, `desplazamiento < 0`) hacen que el repositorio devuelva `errores.ErrEntradaInvalida`.

**Total para el paginador:** `AuditoriaService.Contar(ctx, usuarioID, filtros)` ejecuta `COUNT(*)` con los mismos `WHERE` que `Listar` (ignora `Limite`/`Desplazamiento`).

```go
import (
    "encoding/json"
    "errors"
    "net/http"
    "strconv"
    "time"

    "sistema-tickets/backend/internal/errores"
    "sistema-tickets/backend/internal/repository"
)

func (h *Handler) handleListarAuditoria(w http.ResponseWriter, r *http.Request) {
    usuarioID := obtenerUsuarioIDDesdeJWT(r)

    filtros := &repository.AuditoriaFiltros{}
    if q := r.URL.Query().Get("usuario_id"); q != "" {
        filtros.UsuarioID = &q
    }
    if q := r.URL.Query().Get("tipo_accion"); q != "" {
        filtros.TipoAccion = &q
    }
    if q := r.URL.Query().Get("entidad"); q != "" {
        filtros.Entidad = &q
    }
    if q := r.URL.Query().Get("entidad_id"); q != "" {
        filtros.EntidadID = &q
    }
    if q := r.URL.Query().Get("fecha_desde"); q != "" {
        if t, err := time.Parse(time.RFC3339, q); err == nil {
            filtros.FechaDesde = &t
        }
    }
    if q := r.URL.Query().Get("fecha_hasta"); q != "" {
        if t, err := time.Parse(time.RFC3339, q); err == nil {
            filtros.FechaHasta = &t
        }
    }
    if q := r.URL.Query().Get("limite"); q != "" {
        if n, err := strconv.Atoi(q); err == nil {
            filtros.Limite = &n
        }
    }
    if q := r.URL.Query().Get("desplazamiento"); q != "" {
        if n, err := strconv.Atoi(q); err == nil {
            filtros.Desplazamiento = &n
        }
    }

    listado, err := h.auditoriaService.Listar(r.Context(), usuarioID, filtros)
    if err != nil {
        if errors.Is(err, errores.ErrNoAutorizado) {
            http.Error(w, "solo administradores", http.StatusForbidden)
            return
        }
        if errors.Is(err, errores.ErrEntradaInvalida) {
            http.Error(w, "parámetros de paginación inválidos", http.StatusBadRequest)
            return
        }
        // ...
        return
    }

    total, err := h.auditoriaService.Contar(r.Context(), usuarioID, filtros)
    if err != nil {
        // mismo manejo de errores que Listar
        return
    }

    _ = total // incluir en JSON, p. ej. { "items": listado, "total": total }
    json.NewEncoder(w).Encode(listado)
}
```

## Notas

- `Registrar` no requiere transacción; es un INSERT independiente.
- Los errores de auditoría no deben bloquear la respuesta principal; se puede registrar en segundo plano o ignorar el error si la auditoría es no crítica.
- `Entidad` y `EntidadID` son opcionales; usarlos cuando el evento afecte a un recurso concreto (ticket, usuario, etc.).
