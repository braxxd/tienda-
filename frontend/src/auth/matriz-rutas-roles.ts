import type { RolUsuarioApp } from './roles-app'
import { ROL_USUARIO } from './roles-app'

/**
 * Inventario de rutas sensibles y roles permitidos según **negocio** y **implementación actual**
 * (`router.tsx`, `AppLayout.tsx`, `RutaSoloAdmin`, `RutaTicketsLectura`, `RutaTicketsSolicitanteOAdmin`, `ProtectedLayout`).
 *
 * Roles (`ROL_USUARIO`): {@link ROL_USUARIO}
 */

/** Cómo se restringe el acceso en el router o layout. */
export type TipoProteccionRuta =
  | 'publica'
  | 'publica_sesion_redirige'
  | 'solo_autenticado'
  | 'solo_administrador'
  | 'solicitante_o_administrador'
  | 'tickets_lectura_tres_roles'
  | 'tickets_nuevo_solo_solicitante_admin'

export interface RegistroRutaSensible {
  /** Ruta o patrón (React Router). */
  readonly ruta: string
  /** Descripción breve del recurso. */
  readonly descripcion: string
  readonly tipoProteccion: TipoProteccionRuta
  /**
   * Roles que **pueden** usar la ruta tras autenticarse (cuando aplica).
   * Vacío con `publica` / `publica_sesion_redirige`.
   */
  readonly rolesPermitidos: readonly RolUsuarioApp[]
  /**
   * Si el ítem aparece en el menú lateral (`AppLayout`), qué roles lo ven.
   * `null` = no aplica (ruta pública o sin entrada de menú).
   */
  readonly rolesEnMenuLateral: readonly RolUsuarioApp[] | null
  /** Detalle de guards, redirects o brechas conocidas. */
  readonly notas: string
}

/**
 * Tabla maestra: mantener alineada con `src/app/router.tsx` y reglas de negocio.
 *
 * **Brecha conocida:** `/demo/adjunto` está permitida en router para **cualquier** usuario autenticado;
 * el menú solo muestra el enlace a **administrador** e **imagen**. Un solicitante puede abrir la URL a mano.
 */
export const MATRIZ_RUTAS_SENSIBLES: readonly RegistroRutaSensible[] = [
  {
    ruta: '/',
    descripcion: 'Raíz pública (redirección a login)',
    tipoProteccion: 'publica',
    rolesPermitidos: [],
    rolesEnMenuLateral: null,
    notas: '`Navigate` a `/login`; no muestra landing institucional.',
  },
  {
    ruta: '/login',
    descripcion: 'Inicio de sesión',
    tipoProteccion: 'publica_sesion_redirige',
    rolesPermitidos: [],
    rolesEnMenuLateral: null,
    notas:
      'Sin token. Si ya hay sesión válida (`RutaLoginPublica`), redirige a `/app`.',
  },
  {
    ruta: '/app',
    descripcion: 'Inicio del área autenticada',
    tipoProteccion: 'solo_autenticado',
    rolesPermitidos: [
      ROL_USUARIO.administrador,
      ROL_USUARIO.solicitante,
      ROL_USUARIO.imagen,
    ],
    rolesEnMenuLateral: [
      ROL_USUARIO.administrador,
      ROL_USUARIO.solicitante,
      ROL_USUARIO.imagen,
    ],
    notas: '`ProtectedLayout` exige sesión; sin restricción de rol en router.',
  },
  {
    ruta: '/tickets',
    descripcion: 'Listado de tickets',
    tipoProteccion: 'tickets_lectura_tres_roles',
    rolesPermitidos: [ROL_USUARIO.solicitante, ROL_USUARIO.administrador, ROL_USUARIO.imagen],
    rolesEnMenuLateral: [ROL_USUARIO.solicitante, ROL_USUARIO.administrador, ROL_USUARIO.imagen],
    notas:
      '`RutaTicketsLectura`. Mismo alcance que `GET /api/tickets` (Listar por rol). Imagen: cola departamento Imagen.',
  },
  {
    ruta: '/tickets/nuevo',
    descripcion: 'Alta de ticket (flujo principal solicitante en UI)',
    tipoProteccion: 'tickets_nuevo_solo_solicitante_admin',
    rolesPermitidos: [ROL_USUARIO.solicitante, ROL_USUARIO.administrador],
    rolesEnMenuLateral: [ROL_USUARIO.solicitante, ROL_USUARIO.administrador],
    notas:
      '`RutaTicketsSolicitanteOAdmin` + `usuarioPuedeCrearTicketEnUi`. `POST /api/tickets` solo solicitante/admin; imagen → `/app`.',
  },
  {
    ruta: '/tickets/:ticketId',
    descripcion: 'Detalle de ticket',
    tipoProteccion: 'tickets_lectura_tres_roles',
    rolesPermitidos: [ROL_USUARIO.solicitante, ROL_USUARIO.administrador, ROL_USUARIO.imagen],
    rolesEnMenuLateral: [ROL_USUARIO.solicitante, ROL_USUARIO.administrador, ROL_USUARIO.imagen],
    notas: '`RutaTicketsLectura`. Permisos de lectura en API (`ObtenerPorID` por participación).',
  },
  {
    ruta: '/perfil',
    descripcion: 'Perfil (sesión + departamentos)',
    tipoProteccion: 'solo_autenticado',
    rolesPermitidos: [
      ROL_USUARIO.administrador,
      ROL_USUARIO.solicitante,
      ROL_USUARIO.imagen,
    ],
    rolesEnMenuLateral: [
      ROL_USUARIO.administrador,
      ROL_USUARIO.solicitante,
      ROL_USUARIO.imagen,
    ],
    notas: 'Sin guard de rol; enlaces extra a admin según página.',
  },
  {
    ruta: '/demo/adjunto',
    descripcion: 'Demo técnica de adjuntos',
    tipoProteccion: 'solo_autenticado',
    rolesPermitidos: [
      ROL_USUARIO.administrador,
      ROL_USUARIO.solicitante,
      ROL_USUARIO.imagen,
    ],
    rolesEnMenuLateral: [ROL_USUARIO.administrador, ROL_USUARIO.imagen],
    notas:
      'Router: cualquier autenticado. Menú: solo admin e imagen (solicitante no ve el ítem).',
  },
  {
    ruta: '/admin/usuarios',
    descripcion: 'Listado de usuarios (administración)',
    tipoProteccion: 'solo_administrador',
    rolesPermitidos: [ROL_USUARIO.administrador],
    rolesEnMenuLateral: [ROL_USUARIO.administrador],
    notas: '`RutaSoloAdmin`. Otros roles → `/app` con state `solo-admin`.',
  },
  {
    ruta: '/admin/usuarios/nuevo',
    descripcion: 'Alta de usuario (administración)',
    tipoProteccion: 'solo_administrador',
    rolesPermitidos: [ROL_USUARIO.administrador],
    rolesEnMenuLateral: [ROL_USUARIO.administrador],
    notas:
      '`RutaSoloAdmin`. Alta vía `POST /api/usuarios` (`CrearUsuarioCuerpo`); ruta SPA `RUTA_ADMIN_USUARIO_NUEVO`. Declarada en router **antes** de `admin/usuarios/:id` para no confundir `nuevo` con UUID.',
  },
  {
    ruta: '/admin/usuarios/:id',
    descripcion: 'Edición de usuario',
    tipoProteccion: 'solo_administrador',
    rolesPermitidos: [ROL_USUARIO.administrador],
    rolesEnMenuLateral: [ROL_USUARIO.administrador],
    notas: 'Mismo guard que el listado admin.',
  },
  {
    ruta: '*',
    descripcion: 'Rutas no definidas',
    tipoProteccion: 'publica',
    rolesPermitidos: [],
    rolesEnMenuLateral: null,
    notas: '`NotFoundPage`; no exige sesión.',
  },
]
