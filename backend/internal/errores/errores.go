// Package errores define errores de dominio y traduce errores de BD a mensajes
// seguros para el cliente. No se exponen mensajes crudos de PostgreSQL.
package errores

import (
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// Errores sentinela que los handlers pueden usar para elegir código HTTP.
var (
	ErrNoEncontrado           = errors.New("recurso no encontrado")
	ErrDuplicado              = errors.New("recurso duplicado")
	ErrViolacionFK            = errors.New("referencia inválida")
	ErrEntradaInvalida        = errors.New("entrada inválida")
	ErrInterno                = errors.New("error interno")
	ErrCredencialesInvalidas  = errors.New("credenciales inválidas")
	ErrRefreshTokenInvalido   = errors.New("refresh token inválido")
	ErrRefreshTokenExpirado   = errors.New("refresh token expirado")
	ErrSinUsuariosDisponibles = errors.New("no hay usuarios disponibles para asignar")
	ErrNoAutorizado           = errors.New("no autorizado")
	// ErrDemasiadosIntentos: rate limit en login (429). Mensaje de cliente genérico: no indica si el email existe ni detalles de credenciales.
	ErrDemasiadosIntentos = errors.New("demasiados intentos")
)

// Códigos SQLSTATE de PostgreSQL que mapeamos.
const (
	sqlstateUniqueViolation     = "23505"
	sqlstateForeignKeyViolation = "23503"
	sqlstateNotNullViolation    = "23502"
	sqlstateCheckViolation      = "23514"
	sqlstateInvalidTextRepr     = "22P02"
)

// ErrConMensaje envuelve un error con un mensaje amigable para el cliente.
type ErrConMensaje struct {
	Err     error
	Mensaje string
}

func (e *ErrConMensaje) Error() string {
	if e.Mensaje != "" {
		return e.Mensaje
	}
	return e.Err.Error()
}

func (e *ErrConMensaje) Unwrap() error {
	return e.Err
}

// ErrorTicketCerradoMensajes devuelve ErrConMensaje para 400 cuando el ticket está cerrado (Fase 9/10).
func ErrorTicketCerradoMensajes() error {
	return &ErrConMensaje{Err: ErrEntradaInvalida, Mensaje: "No se pueden agregar mensajes a un ticket cerrado"}
}

// ErrorTicketCerradoAdjuntos devuelve ErrConMensaje para 400 cuando el ticket está cerrado (Fase 9/10).
func ErrorTicketCerradoAdjuntos() error {
	return &ErrConMensaje{Err: ErrEntradaInvalida, Mensaje: "No se pueden adjuntar archivos a un ticket cerrado"}
}

// ErrorDepartamentoSolicitanteDistintoCreador devuelve ErrConMensaje cuando el body indica un departamento
// solicitante distinto al del usuario creador (Fase 12; no aplica a administrador).
func ErrorDepartamentoSolicitanteDistintoCreador() error {
	return &ErrConMensaje{
		Err:     ErrEntradaInvalida,
		Mensaje: "El departamento solicitante debe coincidir con el departamento de su usuario",
	}
}

// ErrorTipoMimeAdjuntoNoPermitido indica que el Content-Type del archivo no está en la lista blanca del negocio.
func ErrorTipoMimeAdjuntoNoPermitido() error {
	return &ErrConMensaje{
		Err:     ErrEntradaInvalida,
		Mensaje: "Tipo de archivo no permitido. Use imágenes (JPEG, PNG, GIF, WebP), PDF, texto plano, CSV u Office (Word, Excel, PowerPoint) en formatos admitidos",
	}
}

// ErrorAdjuntoTamanoExcedeLimite indica que el archivo supera el máximo permitido para su tipo MIME.
func ErrorAdjuntoTamanoExcedeLimite(limiteBytes int64) error {
	var mensaje string
	switch {
	case limiteBytes >= 1048576:
		mensaje = fmt.Sprintf("El archivo supera el tamaño máximo permitido para su tipo (máximo %d MiB)", limiteBytes/(1024*1024))
	case limiteBytes >= 1024:
		mensaje = fmt.Sprintf("El archivo supera el tamaño máximo permitido para su tipo (máximo %d KiB)", limiteBytes/1024)
	default:
		mensaje = fmt.Sprintf("El archivo supera el tamaño máximo permitido para su tipo (máximo %d bytes)", limiteBytes)
	}
	return &ErrConMensaje{Err: ErrEntradaInvalida, Mensaje: mensaje}
}

// ErrorAdjuntoContenidoNoCoincideTipo indica que el archivo no coincide con el tipo MIME declarado (anti-spoofing).
func ErrorAdjuntoContenidoNoCoincideTipo() error {
	return &ErrConMensaje{
		Err:     ErrEntradaInvalida,
		Mensaje: "El contenido del archivo no coincide con el tipo declarado",
	}
}

// ErrorAdjuntoArchivoVacio indica que no se recibió ningún byte de contenido.
func ErrorAdjuntoArchivoVacio() error {
	return &ErrConMensaje{
		Err:     ErrEntradaInvalida,
		Mensaje: "El archivo está vacío o no se pudo leer",
	}
}

// TraducirErrorBD convierte errores de pgx/postgres a errores de dominio.
// Los handlers deben usar errors.Is() para decidir el código HTTP:
//   - ErrNoEncontrado -> 404
//   - ErrDuplicado -> 409 Conflict
//   - ErrViolacionFK, ErrEntradaInvalida -> 400 Bad Request
//   - otros -> 500 (no exponer detalles internos)
func TraducirErrorBD(err error) error {
	if err == nil {
		return nil
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNoEncontrado
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.Code {
		case sqlstateUniqueViolation:
			return mensajeDuplicado(pgErr)
		case sqlstateForeignKeyViolation:
			return ErrViolacionFK
		case sqlstateNotNullViolation, sqlstateCheckViolation:
			return ErrEntradaInvalida
		case sqlstateInvalidTextRepr:
			return ErrEntradaInvalida
		default:
			return ErrInterno
		}
	}
	return err
}

// mensajeDuplicado devuelve un error con mensaje según la constraint (ej. email duplicado).
func mensajeDuplicado(pgErr *pgconn.PgError) error {
	msg := "recurso duplicado"
	if pgErr.ConstraintName != "" {
		switch pgErr.ConstraintName {
		case "usuarios_email_key", "usuarios_email_unique":
			msg = "email ya registrado"
		case "tokens_refresh_token_hash_key":
			msg = "token duplicado"
		}
	}
	return &ErrConMensaje{Err: ErrDuplicado, Mensaje: msg}
}

// MensajeParaCliente devuelve un mensaje seguro para el cliente según el error.
func MensajeParaCliente(err error) string {
	if err == nil {
		return ""
	}
	var e *ErrConMensaje
	if errors.As(err, &e) && e.Mensaje != "" {
		return e.Mensaje
	}
	if errors.Is(err, ErrNoEncontrado) {
		return "recurso no encontrado"
	}
	if errors.Is(err, ErrDuplicado) {
		return "recurso duplicado"
	}
	if errors.Is(err, ErrViolacionFK) {
		return "referencia inválida"
	}
	if errors.Is(err, ErrEntradaInvalida) {
		return "entrada inválida"
	}
	if errors.Is(err, ErrInterno) {
		return "error interno"
	}
	if errors.Is(err, ErrCredencialesInvalidas) {
		return "credenciales inválidas"
	}
	if errors.Is(err, ErrRefreshTokenInvalido) {
		return "refresh token inválido"
	}
	if errors.Is(err, ErrRefreshTokenExpirado) {
		return "refresh token expirado"
	}
	if errors.Is(err, ErrSinUsuariosDisponibles) {
		return "no hay usuarios disponibles para asignar"
	}
	if errors.Is(err, ErrNoAutorizado) {
		return "no autorizado"
	}
	if errors.Is(err, ErrDemasiadosIntentos) {
		return "demasiados intentos, reintente más tarde"
	}
	return "error interno"
}

// CodigoHTTP sugiere el código HTTP según el error traducido.
// Uso en handlers: err = errores.TraducirErrorBD(repoErr); código := errores.CodigoHTTP(err)
const (
	HTTPOk                  = 200
	HTTPBadRequest          = 400
	HTTPUnauthorized        = 401
	HTTPForbidden           = 403
	HTTPNotFound            = 404
	HTTPConflict            = 409
	HTTPTooManyRequests     = 429
	HTTPInternalServerError = 500
)

// CodigoHTTP devuelve 404, 409, 400 o 500 según el tipo de error.
func CodigoHTTP(err error) int {
	if err == nil {
		return HTTPOk
	}
	if errors.Is(err, ErrNoEncontrado) {
		return HTTPNotFound
	}
	if errors.Is(err, ErrCredencialesInvalidas) || errors.Is(err, ErrRefreshTokenInvalido) || errors.Is(err, ErrRefreshTokenExpirado) {
		return HTTPUnauthorized
	}
	if errors.Is(err, ErrNoAutorizado) {
		return HTTPForbidden
	}
	if errors.Is(err, ErrDemasiadosIntentos) {
		return HTTPTooManyRequests
	}
	if errors.Is(err, ErrSinUsuariosDisponibles) {
		return HTTPBadRequest
	}
	if errors.Is(err, ErrDuplicado) {
		return HTTPConflict
	}
	if errors.Is(err, ErrViolacionFK) || errors.Is(err, ErrEntradaInvalida) {
		return HTTPBadRequest
	}
	if errors.Is(err, ErrInterno) {
		return HTTPInternalServerError
	}
	return HTTPInternalServerError
}
