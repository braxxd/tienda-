/**
 * Valores de `rol` en JWT / API, alineados a `domain.RolUsuario` en el backend.
 */
export const ROL_USUARIO = {
  administrador: 'administrador',
  solicitante: 'solicitante',
  imagen: 'imagen',
} as const

export type RolUsuarioApp = (typeof ROL_USUARIO)[keyof typeof ROL_USUARIO]

/**
 * Listado, detalle, home (KPI / resumen) y enlaces a Mis tickets: **solicitante**, **administrador** e **imagen**.
 * Mismo alcance que `GET /api/tickets` y `GET /api/tickets/resumen` en backend (`TicketService.Listar` / `ResumenHome`).
 */
export const usuarioPuedeAccederModuloTickets = (
  usuarioTieneRol: (rol: string) => boolean,
): boolean =>
  usuarioTieneRol(ROL_USUARIO.solicitante) ||
  usuarioTieneRol(ROL_USUARIO.administrador) ||
  usuarioTieneRol(ROL_USUARIO.imagen)

/**
 * Alta de ticket en UI (`POST /api/tickets` con `verificarSolicitanteOAdmin`): solo **solicitante** y **administrador**.
 */
export const usuarioPuedeCrearTicketEnUi = (
  usuarioTieneRol: (rol: string) => boolean,
): boolean =>
  usuarioTieneRol(ROL_USUARIO.solicitante) || usuarioTieneRol(ROL_USUARIO.administrador)
