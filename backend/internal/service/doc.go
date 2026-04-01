// Package service contiene la lógica de negocio.
//
// Notificaciones (NotificacionService):
// ListarPorUsuario y MarcarComoLeida reciben usuarioID del handler; el handler debe
// validar que usuarioID sea el del usuario autenticado (JWT/sesión).
// Los servicios reciben repositorios inyectados y no acceden a la BD directamente.
//
// Tickets (TicketService):
// Listar(ctx, usuarioID, filtros) — Opción A: un solo método con filtros opcionales.
//   - Solicitante/Imagen: filtros se ignora (puede ser nil).
//   - Admin: filtros nil = todos; filtros con valores = filtrar por estado, tipo_solicitud,
//     departamento_solicitante_id, usuario_creador_id, responsable_id.
//   - El handler usa TicketFiltrosDesdeQuery para mapear query params a repository.TicketFiltros:
//     GET /tickets?estado=pendiente&tipo_solicitud=verificacion_estudio&...
//
// Orden y formato de respuesta (5.5.7):
//   - Orden: fecha_creacion DESC (ya aplicado en TicketRepository en todos los métodos de lista).
//   - Formato: solo domain.Ticket (IDs de creador, responsable, departamento; sin objetos anidados).
//     El frontend puede usar los IDs para resolver nombres si lo necesita, o el endpoint de detalle
//     GET /tickets/:id puede devolver datos relacionados en el futuro.
//
// Usuarios (UsuarioService):
// No hay endpoint de auto-registro. Los usuarios se crean únicamente vía administrador
// (alta, edición, consulta por ID). El handler debe exigir rol administrador en estas rutas.
//
// Departamentos (DepartamentoService):
// ObtenerDepartamentoImagen se usa para Round Robin en la asignación de tickets.
// El TicketService lo invoca al crear un ticket para obtener el departamento Imagen
// y distribuir la carga entre sus usuarios activos.
//
// Validación de contraseñas (AuthService):
// NewServices inyecta ContraseñaBcrypt salvo AUTH_DEV_PLACEHOLDER=true (solo desarrollo).
// NewAuthService(nil validator) usa Placeholder para tests. Hash para alta/edición: UsuarioService.HashContraseña (BCRYPT_COST).
// Login: fallos de credenciales siempre ErrCredencialesInvalidas (401); no loguear contraseñas ni hashes completos.
//
// Auditoría (AuditoriaService) — 5.10.5, 5.10.6:
// Los handlers deben invocar AuditoriaService.Registrar tras ciertas acciones:
//   - Tras login exitoso: TipoAccionLogin, DetallesLogin (ip, user_agent).
//   - Tras login fallido: TipoAccionLoginFallido, DetallesLogin (ip, user_agent); UsuarioID nil.
//   - Tras logout: TipoAccionLogout, DetallesLogout (ip).
//   - Tras alta de usuario: TipoAccionAltaUsuario, DetallesAltaUsuario (email, rol).
//   - Tras actualizar usuario: TipoAccionActualizarUsuario, DetallesActualizarUsuario.
//   - Opcional: tras crear ticket, cambiar estado, reasignar, crear mensaje.
// Listar(ctx, usuarioID, filtros) devuelve el log de auditoría; solo administradores.
// Ver docs/auditoria-handlers.md para ejemplos de código.
package service
