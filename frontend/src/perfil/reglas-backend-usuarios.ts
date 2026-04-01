/**
 * **Fase 4.1 — Reglas en backend para usuarios por id**
 *
 * En este repositorio, las rutas bajo **`/api/usuarios/{id}`** pasan por adaptadores chi que llaman a
 * **`verificarAdmin`** antes de ejecutar la lógica:
 * - `GET /api/usuarios/{id}` → `handleObtenerUsuarioRoute`
 * - `PUT /api/usuarios/{id}` → `handleActualizarUsuarioRoute`
 *
 * @see `backend/internal/handler/router_adapters.go` (líneas 14–38)
 * @see `backend/internal/handler/usuario_handler.go` — módulo de handlers (6.4), “Solo administradores”
 * @see `verificarAdmin` — exige `RolAdministrador` (`ErrNoAutorizado` si no)
 *
 * **Consecuencia:** un usuario **solicitante** o **imagen** **no** puede usar esas rutas como “mi perfil”,
 * ni siquiera con `{id}` igual a su propio UUID, **sin cambiar la API** (p. ej. `GET/PATCH /api/me` o reglas
 * “solo propio id”).
 *
 * **Estrategia producto (C + A, B reservado):**
 * - **C** — Perfil / “mi cuenta” mínima: email + claims JWT (sin esas rutas).
 * - **A** — Pantalla **Usuarios** solo para **administrador** usando `GET /api/usuarios` y `GET/PUT /api/usuarios/{id}`.
 *   El backend también expone **`POST /api/usuarios`** (alta); contrato y tipo **`CrearUsuarioCuerpo`** en
 *   `src/types/usuario-api.ts`. La SPA prevé ruta dedicada **`/admin/usuarios/nuevo`** (`RUTA_ADMIN_USUARIO_NUEVO`), no
 *   reutilizar la pantalla de edición en modo “nuevo”.
 * - **B** — `/me` o similar solo si el negocio pide edición de perfil para todos los roles.
 *
 * **Fase 4.3 — Probar 403 (regla solo admin):** con token de usuario **no** administrador, `GET /api/usuarios`
 * con `Authorization: Bearer` debe responder **403**. En la SPA, `RutaSoloAdmin` evita la pantalla; la prueba
 * real del backend es con `curl` o cliente HTTP contra el API.
 */
export const RUTAS_USUARIO_POR_ID_REQUIEREN_ADMIN_EN_ESTE_PROYECTO = true as const

/** Texto breve para UI (Perfil) — evita prometer edición vía `GET/PUT /api/usuarios/{id}` a no administradores. */
export const TEXTO_AYUDA_PERFIL_Y_API_USUARIOS =
  'En el backend, GET y PUT sobre /api/usuarios/{id} exigen rol administrador. Esta vista de perfil (opción C) no usa esas rutas para editar tus datos: solo sesión y JWT. La gestión de usuarios (opción A) está en la sección Usuarios, solo para administradores. Un endpoint tipo /me (opción B) queda para cuando el negocio lo pida.'
