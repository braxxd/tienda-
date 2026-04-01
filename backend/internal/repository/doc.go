// Package repository define las interfaces e implementaciones de acceso a datos.
//
// Ubicación: internal/repository.
// Convención: una interfaz por entidad en su propio archivo (ej. usuario_repository.go).
// Nombres: XxxRepository para la interfaz; métodos con verbo inicial: Crear, ObtenerPorID,
// Listar, Actualizar, etc. El primer parámetro de cada método es context.Context.
// Las implementaciones reciben database.Querier (pool o tx) en el constructor.
// Para operaciones que tocan varias tablas, usar Repositories.RunInTransaction(ctx, fn).
package repository
