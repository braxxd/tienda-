// Package errores mapea errores de pgx/PostgreSQL a errores de dominio seguros.
//
// Uso en handlers:
//
//	errRepo := repos.Usuario.Crear(ctx, usuario)
//	if errRepo != nil {
//	    err := errores.TraducirErrorBD(errRepo)
//	    http.Error(w, errores.MensajeParaCliente(err), errores.CodigoHTTP(err))
//	    return
//	}
//
// Códigos HTTP sugeridos:
//   - ErrNoEncontrado -> 404
//   - ErrDuplicado (ej. email ya registrado) -> 409
//   - ErrViolacionFK, ErrEntradaInvalida -> 400
//   - ErrInterno, otros -> 500
//
// No exponer mensajes crudos de la BD al cliente.
package errores
