// Package domain define los tipos de dominio del sistema de tickets:
// entidades (Usuario, Departamento, Ticket, Mensaje, etc.) y enums
// que reflejan las tablas y tipos de PostgreSQL.
//
// Convenciones de tipos (aplicadas en todos los structs):
//
//   - IDs (UUID): string con el UUID en formato texto. Sin dependencia externa;
//     el driver pgx lee/escribe UUID como string. Nullable = *string.
//   - Fechas: time.Time (TIMESTAMPTZ en BD). Nullable = *time.Time.
//   - Un único archivo types.go; nombres alineados al esquema (diseno-bd.md).
//
// Tags: db:"snake_case" para el driver (pgx); json:"camelCase" para la API.
// Campos opcionales/nullable llevan omitempty en json para no serializar cuando son nil.
//
// Validación 3.15: structs y enums revisados contra 001_esquema_inicial.sql y diseno-bd.md.
// Enums coinciden exactamente con PostgreSQL (mismos valores string) para insert/update.
package domain

import (
	"database/sql/driver"
	"fmt"
	"time"
)

// RolUsuario corresponde al enum rol_usuario en PostgreSQL.
const (
	RolAdministrador RolUsuario = "administrador"
	RolSolicitante   RolUsuario = "solicitante"
	RolImagen        RolUsuario = "imagen"
)

type RolUsuario string

func (r RolUsuario) Value() (driver.Value, error) { return string(r), nil }

func (r *RolUsuario) Scan(value interface{}) error {
	if value == nil {
		*r = ""
		return nil
	}
	s, err := enumString(value)
	if err != nil {
		return err
	}
	*r = RolUsuario(s)
	return nil
}

// EstadoTicket corresponde al enum estado_ticket en PostgreSQL.
const (
	EstadoPendiente  EstadoTicket = "pendiente"
	EstadoEnProceso  EstadoTicket = "en_proceso"
	EstadoFinalizado EstadoTicket = "finalizado"
	EstadoCancelado  EstadoTicket = "cancelado"
)

type EstadoTicket string

func (e EstadoTicket) Value() (driver.Value, error) { return string(e), nil }

func (e *EstadoTicket) Scan(value interface{}) error {
	if value == nil {
		*e = ""
		return nil
	}
	s, err := enumString(value)
	if err != nil {
		return err
	}
	*e = EstadoTicket(s)
	return nil
}

// EsTicketCerrado indica si el ticket está cerrado (finalizado o cancelado).
// Un ticket cerrado no debe admitir mensajes ni adjuntos nuevos (Fase 10).
func EsTicketCerrado(estado EstadoTicket) bool {
	return estado == EstadoFinalizado || estado == EstadoCancelado
}

// EsTicketSinAsignar indica ticket sin responsable y aún abierto (pendiente o en_proceso).
// Definición producto: docs/metricas-ticket-fase0.md (Paso A1).
func EsTicketSinAsignar(t *Ticket) bool {
	if t == nil {
		return false
	}
	if t.ResponsableID != nil {
		return false
	}
	return !EsTicketCerrado(t.Estado)
}

// TipoSolicitud corresponde al enum tipo_solicitud en PostgreSQL.
const (
	TipoSolicitudVerificacionEstudio    TipoSolicitud = "verificacion_estudio"
	TipoSolicitudValidacionReporte     TipoSolicitud = "validacion_reporte"
	TipoSolicitudAnulacionFactura      TipoSolicitud = "anulacion_factura"
	TipoSolicitudValidacionSeguro      TipoSolicitud = "validacion_seguro"
	TipoSolicitudCorreccionAdministrativa TipoSolicitud = "correccion_administrativa"
	TipoSolicitudOtro                  TipoSolicitud = "otro"
)

type TipoSolicitud string

func (t TipoSolicitud) Value() (driver.Value, error) { return string(t), nil }

func (t *TipoSolicitud) Scan(value interface{}) error {
	if value == nil {
		*t = ""
		return nil
	}
	s, err := enumString(value)
	if err != nil {
		return err
	}
	*t = TipoSolicitud(s)
	return nil
}

// TipoNotificacion corresponde al enum tipo_notificacion en PostgreSQL.
const (
	TipoNotificacionAsignado      TipoNotificacion = "asignado"
	TipoNotificacionNuevaRespuesta TipoNotificacion = "nueva_respuesta"
	TipoNotificacionFinalizado    TipoNotificacion = "finalizado"
	TipoNotificacionCancelado     TipoNotificacion = "cancelado"
)

type TipoNotificacion string

func (t TipoNotificacion) Value() (driver.Value, error) { return string(t), nil }

func (t *TipoNotificacion) Scan(value interface{}) error {
	if value == nil {
		*t = ""
		return nil
	}
	s, err := enumString(value)
	if err != nil {
		return err
	}
	*t = TipoNotificacion(s)
	return nil
}

// enumString convierte el valor devuelto por el driver ([]byte o string) a string.
func enumString(value interface{}) (string, error) {
	switch v := value.(type) {
	case []byte:
		return string(v), nil
	case string:
		return v, nil
	default:
		return "", fmt.Errorf("valor de enum inesperado: %T", value)
	}
}

// Departamento corresponde a la tabla departamentos.
type Departamento struct {
	ID        string    `db:"id" json:"id"`
	Nombre    string    `db:"nombre" json:"nombre"`
	EsImagen  bool      `db:"es_imagen" json:"esImagen"`
	CreadoEn  time.Time `db:"creado_en" json:"creadoEn"`
}

// Usuario corresponde a la tabla usuarios.
// PasswordHash es el bcrypt (o vacío si NULL en BD); no se serializa en JSON de la API.
type Usuario struct {
	ID             string     `db:"id" json:"id"`
	Nombre         string     `db:"nombre" json:"nombre"`
	Email          string     `db:"email" json:"email"`
	DepartamentoID string     `db:"departamento_id" json:"departamentoId"`
	Rol            RolUsuario `db:"rol" json:"rol"`
	Activo         bool       `db:"activo" json:"activo"`
	PasswordHash   string     `db:"password_hash" json:"-"`
	CreadoEn       time.Time  `db:"creado_en" json:"creadoEn"`
	ActualizadoEn  time.Time  `db:"actualizado_en" json:"actualizadoEn"`
}

// TokenRefresh corresponde a la tabla tokens_refresh. Uso interno (auth); no se expone en la API.
type TokenRefresh struct {
	ID         string    `db:"id" json:"-"`
	UsuarioID  string    `db:"usuario_id" json:"-"`
	TokenHash  string    `db:"token_hash" json:"-"`
	ExpiraEn   time.Time `db:"expira_en" json:"-"`
	Revocado   bool      `db:"revocado" json:"-"`
	CreadoEn   time.Time `db:"creado_en" json:"-"`
}

// Ticket corresponde a la tabla tickets. ResponsableID y FechaCierre son opcionales (NULL en BD).
// Sin responsable: ResponsableID nil; métrica «sin asignar»: ver EsTicketSinAsignar y metricas-ticket-fase0.md.
type Ticket struct {
	ID                        string      `db:"id" json:"id"`
	TipoSolicitud             TipoSolicitud `db:"tipo_solicitud" json:"tipoSolicitud"`
	Descripcion               string      `db:"descripcion" json:"descripcion"`
	UsuarioCreadorID          string      `db:"usuario_creador_id" json:"usuarioCreadorId"`
	DepartamentoSolicitanteID string      `db:"departamento_solicitante_id" json:"departamentoSolicitanteId"`
	ResponsableID             *string     `db:"responsable_id" json:"responsableId,omitempty"`
	Estado                    EstadoTicket `db:"estado" json:"estado"`
	FechaCreacion             time.Time   `db:"fecha_creacion" json:"fechaCreacion"`
	FechaCierre               *time.Time  `db:"fecha_cierre" json:"fechaCierre,omitempty"`
	CreadoEn                  time.Time   `db:"creado_en" json:"creadoEn"`
	ActualizadoEn             time.Time   `db:"actualizado_en" json:"actualizadoEn"`
}

// Mensaje corresponde a la tabla mensajes (conversación tipo chat por ticket).
type Mensaje struct {
	ID        string    `db:"id" json:"id"`
	TicketID  string    `db:"ticket_id" json:"ticketId"`
	UsuarioID string    `db:"usuario_id" json:"usuarioId"`
	Contenido string    `db:"contenido" json:"contenido"`
	CreadoEn  time.Time `db:"creado_en" json:"creadoEn"`
}

// Adjunto corresponde a la tabla adjuntos. MensajeID es opcional (NULL si es adjunto al crear el ticket).
type Adjunto struct {
	ID                 string     `db:"id" json:"id"`
	TicketID           string     `db:"ticket_id" json:"ticketId"`
	MensajeID          *string    `db:"mensaje_id" json:"mensajeId,omitempty"`
	NombreArchivo      string     `db:"nombre_archivo" json:"nombreArchivo"`
	RutaAlmacenamiento string     `db:"ruta_almacenamiento" json:"rutaAlmacenamiento"`
	TipoMime           string     `db:"tipo_mime" json:"tipoMime"`
	TamanoBytes        int64      `db:"tamano_bytes" json:"tamanoBytes"`
	SubidoPorID        string     `db:"subido_por_id" json:"subidoPorId"`
	CreadoEn           time.Time  `db:"creado_en" json:"creadoEn"`
}

// Notificacion corresponde a la tabla notificaciones (notificaciones in-app).
type Notificacion struct {
	ID        string           `db:"id" json:"id"`
	UsuarioID string          `db:"usuario_id" json:"usuarioId"`
	TicketID  string          `db:"ticket_id" json:"ticketId"`
	Tipo      TipoNotificacion `db:"tipo" json:"tipo"`
	Leida     bool            `db:"leida" json:"leida"`
	CreadoEn  time.Time       `db:"creado_en" json:"creadoEn"`
}

// HistorialEstado corresponde a la tabla historial_estados. EstadoAnterior es NULL en el primer cambio.
type HistorialEstado struct {
	ID              string       `db:"id" json:"id"`
	TicketID        string       `db:"ticket_id" json:"ticketId"`
	EstadoAnterior  *EstadoTicket `db:"estado_anterior" json:"estadoAnterior,omitempty"`
	EstadoNuevo     EstadoTicket `db:"estado_nuevo" json:"estadoNuevo"`
	UsuarioID       string       `db:"usuario_id" json:"usuarioId"`
	CreadoEn        time.Time    `db:"creado_en" json:"creadoEn"`
}

// HistorialReasignacion corresponde a la tabla historial_reasignaciones. ResponsableAnteriorID es NULL en la primera asignación.
type HistorialReasignacion struct {
	ID                    string     `db:"id" json:"id"`
	TicketID              string     `db:"ticket_id" json:"ticketId"`
	ResponsableAnteriorID *string    `db:"responsable_anterior_id" json:"responsableAnteriorId,omitempty"`
	ResponsableNuevoID    string     `db:"responsable_nuevo_id" json:"responsableNuevoId"`
	UsuarioReasignoID     string     `db:"usuario_reasigno_id" json:"usuarioReasignoId"`
	CreadoEn              time.Time  `db:"creado_en" json:"creadoEn"`
}

// Auditoria corresponde a la tabla auditoria. UsuarioID, Entidad, EntidadID y Detalles son opcionales (NULL en BD).
// Detalles es JSONB; se escanea como []byte (JSON en bruto). Para usarlo como objeto: json.Unmarshal(detalles, &map).
type Auditoria struct {
	ID         string     `db:"id" json:"id"`
	UsuarioID  *string    `db:"usuario_id" json:"usuarioId,omitempty"`
	TipoAccion string     `db:"tipo_accion" json:"tipoAccion"`
	Entidad    *string    `db:"entidad" json:"entidad,omitempty"`
	EntidadID  *string    `db:"entidad_id" json:"entidadId,omitempty"`
	Detalles   []byte     `db:"detalles" json:"detalles,omitempty"`
	CreadoEn   time.Time  `db:"creado_en" json:"creadoEn"`
}
