# Frontend — Sistema de tickets

## Variables de entorno

Copiar `.env.example` a `.env`. Ver comentarios en `.env.example` para `VITE_API_BASE_URL`.

## Desarrollo

```powershell
npm install
npm run dev
```

Por defecto la app sirve en **http://localhost:3000** y el proxy de Vite reenvía **`/api`** a **http://localhost:8080** (API Go).

## Contrato API de autenticación (backend)

Fuente: `backend/internal/handler/router.go`, `backend/internal/handler/auth_handler.go`, `middleware.go` (`RequireAuth` no exige JWT en estas rutas).

| Ruta | Método | Cuerpo (JSON) | Éxito HTTP | Cuerpo de éxito | Rate limit |
|------|--------|---------------|------------|-----------------|------------|
| **`/api/auth/login`** | **POST** | `email`, `contraseña` | **200** | `accessToken`, `refreshToken` | **Sí** — middleware `LoginRateLimit` solo en esta ruta (antes `handleLogin`; sin leer body; 429 + cabecera `Retry-After` si aplica). |
| **`/api/auth/refresh`** | **POST** | `refreshToken` | **200** | `accessToken`, `refreshToken` | No (ruta sin `LoginRateLimit`). |
| **`/api/auth/logout`** | **POST** | `refreshToken` | **204** | Sin cuerpo (`ResponderJSON` con `nil`) | No. |

- **Autorización:** estas tres rutas son **públicas** respecto al middleware de JWT (`rutaRequiereAuth` las excluye); no envían `Authorization: Bearer` obligatorio.
- **Otros métodos** en la misma ruta → **405** con JSON de error (`handleLogin` / `handleRefresh` / `handleLogout`).

### Definición de “sesión OK” en el cliente (F0.2)

- **Usuario logueado (criterio único en UI):** hay **`accessToken`** no vacío en el estado de **`authReducer`** (`AuthState`). Se expone como **`isAuthenticated`** = **`Boolean(accessToken)`** en **`useAuth()`** (`auth-context.tsx`). No existe otro flag paralelo (p. ej. “logged” en `localStorage`).
- **En la práctica:** una sesión utilizable con el backend incluye también **`refreshToken`** no vacío (login y refresh devuelven ambos; el **refresh** ante 401 y el **logout** usan `refreshToken`). La persistencia en **`sessionStorage`** (`auth-storage.ts`) solo rehidrata si **ambos** tokens son strings no vacíos (`esCuerpoValido`).
- **Fuente de verdad:** el **mismo** estado que vive en React (**`useReducer`**) y lo escrito en **`sessionStorage`** bajo **`CLAVE_SESION_SESSION_STORAGE`** tras **`establecerSesion`** / **`actualizarTokens`**; **`cerrarSesion`** vacía ambos. No validamos la firma del JWT en el cliente para decidir “logueado”; coherencia con el servidor vía API y expiración se manejan con refresh / 401.

## Fase F2 — Enrutado

### F2.1 — Punto único de rutas

- **`createBrowserRouter`** y **`AppRouter`** (`<RouterProvider />`) viven en **`src/app/router.tsx`**.
- **`main.tsx`**: **`AuthProvider`** + **`AppRouter`** (sin listas de rutas en el raíz).

### F2.2 — Rutas mínimas de arranque

| Ruta | Página | Notas |
|------|--------|--------|
| **`/`** | `LandingPage` | Landing; F2.3: redirección según sesión |
| **`/login`** | `LoginPage` | Formulario placeholder (sin API aún) |
| **`/app`** | `AppHomePage` | Home autenticado placeholder; F2.4: proteger |
| **`/tickets`** | `ProximamentePagina` | Listado tickets (F3+); ruta ya enlazada en nav |
| **`/perfil`** | `ProximamentePagina` | Perfil (F3+); ruta ya enlazada en nav |
| **`/demo/adjunto`** | `DemoAdjuntoPage` | Demo técnica adjuntos |
| **`*`** | `NotFoundPage` | 404 |

### F2.3 — Contrato de sesión (tokens)

- **`LoginResponse`** (`accessToken`, `refreshToken`) y **`SesionTokens`** (`+ accesoExpiraEnMs?`) en **`src/types/auth.ts`** — alineado al backend; política documentada en JSDoc (refresco ante **401** como base; `exp` del JWT solo para UX / opcional preventivo).
- **`extraerExpUnixDesdeJwtSinValidar`** / **`extraerAccesoExpiraEnMsDesdeJwt`** en **`src/auth/jwt-exp.ts`**: leen claim `exp` **sin validar firma** (no sustituye al servidor).

### Memoria React (sesión)

- **`AuthProvider`** + **`useReducer`** (`auth-reducer.ts`): `accessToken`, `refreshToken`, `usuario` (opcional); **`isAuthenticated`** = `!!accessToken`. Ver **Definición de “sesión OK” en el cliente (F0.2)** arriba.
- Acciones: **`establecerSesion`**, **`actualizarTokens`** (refresh), **`cerrarSesion`** — expuestas en **`useAuth()`** (`AuthContext`). Cierre con revocación en servidor: **`useLogout`** (sección **Logout**).

### Persistencia (`sessionStorage`)

- **Solo `sessionStorage`** (no `localStorage`): sesión por pestaña; al cerrar la pestaña se pierde — mitiga uso en equipos compartidos; **XSS** sigue siendo riesgo (CSP, sin `eval`).
- Clave **`sistema-tickets:sesion:v1`**: JSON con `accessToken`, `refreshToken`, `usuario` opcional.
- **Rehidratación:** `useReducer(..., estadoInicialAuth, (base) => leerSesionPersistida() ?? base)` — un solo arranque desde storage al cargar el provider (sin `useEffect` extra).
- Tras **`establecerSesion`** / **`actualizarTokens`** se vuelve a escribir storage; **`cerrarSesion`** limpia clave y estado.

### Login (API) — paso 2.1

- **`solicitarLogin`** (`src/auth/ejecutar-login-api.ts`): **`POST /api/auth/login`** con **`apiRequest`** y body **`LoginRequest`** — **sin** `Authorization`; **no** usar **`apiRequestAutenticado`**. La **`LoginPage`** debe llamar a esta función (no armar el `fetch` suelto).

### Refresh (API) — paso 2.2

- **`solicitarRefreshTokens`** (`src/lib/api-client.ts`, reexportado en `src/auth/ejecutar-refresh-api.ts`): **`POST /api/auth/refresh`** con body **`RefreshRequest`** — **solo** `apiRequest` (**sin** Bearer). Uso: **bootstrap** (`auth-bootstrap.ts`) y flujo **401** dentro de **`apiRequestAutenticado`** (paso **3.2** `ejecutarPromesaRefreshUnica`; **no** es una petición “autenticada” con interceptor de Bearer).

### Logout (API) — paso 2.3

- **`solicitarLogout`** (`src/auth/ejecutar-logout-api.ts`): **`POST /api/auth/logout`** con body **`LogoutRequest`** (`refreshToken`) — **solo** **`apiRequest`** (sin Bearer); **no** **`apiRequestAutenticado`**.
- **`ejecutarLogoutRemoto`**: envuelve **`solicitarLogout`**; **paso 4.2** — atrapa errores (red/timeout) sin re-lanzar; respuestas HTTP **`!ok`** no lanzan. **`useLogout`** siempre sigue con **`cerrarSesion`**.
- **`useLogout`** (`src/auth/use-logout.ts`): ver **Orden logout — paso 4.1** debajo.
- **`cerrarSesion`** sin llamada API se sigue usando en **401** / refresh inválido (**`RegistroManejadoresSesion401`**).
- **`AppLayout`**: botón **Salir** en la cabecera cuando hay sesión.

### Orden logout — paso 4.1 (checklist auth)

1. **`await ejecutarLogoutRemoto(refreshToken)`** — **`POST /api/auth/logout`** con el **refresh actual** (revocación en servidor; **paso 4.2** — fallos de red no bloquean el resto del flujo).
2. **`cerrarSesion()`** — vaciar estado React + **`sessionStorage`**.
3. **`navigate('/login', { replace: true })`**.

*(Otro **“Paso 4.1”** en este README es **`parseApiError`** en **Cliente HTTP** — tema distinto.)*

### Robustez logout — paso 4.2

- **Objetivo:** aunque **`POST /api/auth/logout`** falle (red, timeout, etc.), el cliente **no** debe dejar **tokens huérfanos** en estado ni **`sessionStorage`**.
- **`ejecutarLogoutRemoto`** (`ejecutar-logout-api.ts`): **`try` / `catch`** vacío — cualquier excepción del **`fetch`** (p. ej. **`ApiNetworkError`**) se ignora; el **`await`** en **`useLogout`** termina y se ejecutan **`cerrarSesion`** y **`navigate`**. **`apiRequest`** no lanza por códigos HTTP: un **4xx/5xx** devuelve **`Response`** y tampoco bloquea el cierre.
- **Orden** sigue siendo **4.1** (intento remoto primero, luego limpieza).

*(En **Cliente HTTP** hay otro **“Paso 4.2”** — cabecera **`Retry-After`** / parseo — distinto de este.)*

### Resto de API con sesión — paso 2.4

- **Recursos protegidos** (tickets, adjuntos, perfil, etc.): usar **`apiRequestAutenticado`** (`src/lib/api-client.ts`) — **no** armar `fetch` con Bearer a mano ni repetir `accessToken` en cada llamada.
- **Bearer centralizado:** el token actual lo aporta **`obtenerAccessTokenParaApi`** (`src/lib/api-auth-token.ts`), registrado una vez desde **`AuthProvider`** con **`registrarObtenedorAccessTokenParaApi(() => estado.accessToken ?? null)`** (`auth-context.tsx`). Así **`apiRequestAutenticado`** solo recibe `path`, `method`, `body`, etc. (**`ApiRequestInputAutenticado`** omite `accessToken`).
- **401 → refresh → reintento** ya ocurre **dentro** de **`apiRequestAutenticado`** (pasos **3.1–3.5**). La **`Response` que devuelve la función** es la **final** tras ese ciclo; si aplica **fallo — paso 3.5**, el caller sigue recibiendo esa `Response` pero la sesión ya se cerró vía **`onSesionInvalida`**. Errores en UI: **paso 3.6**.
- **Pitfall — no parsear el primer 401 como error de UI:** si el access venció y el refresh es válido, el usuario **no** debe ver el mensaje de **`parseApiError`** / **`extraerMensajeErrorApi`** aplicado a la **primera** respuesta 401 (esa respuesta no se expone como fallo al caller si el refresh tiene éxito). Tras **`await apiRequestAutenticado(...)`**, para `!ok` usar helpers **tras autenticado** (**paso 3.6**). Detalle: **UX de error — paso 3.6** y **Cliente HTTP** → **Política de errores HTTP (F3 — paso 0.3)**.

### Detección 401 → refresh — paso 3.1

- **Ámbito:** solo **`apiRequestAutenticado`** (`src/lib/api-client.ts`). Tras la primera petición con Bearer, si **`res.status === 401`**:
  - **Si** `path` **no** está en **`RUTAS_SIN_REFRESH_ANTE_401`** → se entra al flujo de refresh (cola **`ejecutarPromesaRefreshUnica`**, luego reintento de la petición original; ver F2.5 / **Cliente HTTP**).
  - **Si** `path` es **`/api/auth/login`** o **`/api/auth/refresh`** → **no** se dispara refresh: se devuelve ese **401** (evita bucles: el refresh HTTP ya usa **`apiRequest`** sin esta capa; login tampoco debe encadenar otro refresh).
- **Constante exportada:** **`RUTAS_SIN_REFRESH_ANTE_401`** — lista cerrada en código; cualquier otra ruta protegida con 401 dispara la detección.
- En la práctica, login y refresh se llaman con **`apiRequest`** / helpers (`solicitarLogin`, `solicitarRefreshTokens`), no con **`apiRequestAutenticado`**; las exclusiones cubren rutas equivocadas o usos futuros.

### Single-flight refresh — paso 3.2

- **Archivo:** `src/lib/api-auth-refresh-queue.ts` — export **`ejecutarPromesaRefreshUnica`**. **Pitfall (servidor):** sin cola, varios refreshes concurrentes pueden invalidar o rotar el refresh en el backend de forma incompatible — ver **paso 3.6**.
- **Uso:** `api-client.ts` → **`ejecutarRefreshSingleFlight`** (no exportada) envuelve el `POST /api/auth/refresh` + **`onTokensRefrescados`** (paso **3.3**) en **`ejecutarPromesaRefreshUnica(() => …)`**.
- **Comportamiento:** si ya hay un refresh en curso (`promesaRefreshUnica != null`), **no** se llama otra vez a `operacion()`; se devuelve la **misma** `Promise<LoginResponse | null>` — todas las **`apiRequestAutenticado`** que esperaban refresh obtienen el **mismo** resultado. Cuando la promesa termina (éxito o fallo), **`finally`** pone la cola a **`null`** para la siguiente oleada.
- **Por qué:** evita N llamadas simultáneas a **`/api/auth/refresh`** cuando muchas rutas devuelven 401 a la vez (mismo access vencido).
- Tras resolver el refresh compartido, **cada** caller sigue con **su** reintento de la petición original (método/URL/body propios) con el nuevo access.

### Éxito refresh — persistencia — paso 3.3

- **Cadena:** `realizarRefreshHttp` (`api-client.ts`) parsea **`LoginResponse`** → **`manejadores.onTokensRefrescados(accessToken, refreshToken)`** → en **`RegistroManejadoresSesion401`** eso llama a **`actualizarTokens`** (`auth-context.tsx`).
- **`actualizarTokens`:** `dispatch` **`auth/actualizarTokens`** (`auth-reducer.ts`) — conserva **`usuario`**, actualiza solo **`accessToken`** y **`refreshToken`**; a continuación **`guardarSesionEnSessionStorage`** con el **`usuario`** actual (`estadoAuthRef`) para que pestaña y estado sigan alineados.
- **Bootstrap** (`auth-bootstrap.ts`): un refresh preventivo exitoso usa el **mismo** **`actualizarTokens`** — misma política de persistencia (paso 3.3).
- Tras **3.3**, el obtenedor en **`AuthProvider`** queda alineado para **peticiones posteriores**; el **reintento inmediato** del flujo 401 no depende de eso — ver **paso 3.4**.

### Reintento tras refresh — paso 3.4

- **Dónde:** segundo `apiRequest` dentro de **`apiRequestAutenticado`** (`api-client.ts`), tras **`tokens = await ejecutarRefreshSingleFlight()`** con éxito.
- **Qué se repite:** la misma **`input`** (método, `path`, `body`, `headers`, `timeoutMs`) — **una sola vez**.
- **Bearer del reintento:** **`accessToken: tokens.accessToken`** tomado del **`LoginResponse`** devuelto por el refresh, **no** una segunda llamada a **`obtenerAccessTokenParaApi()`**. Motivo: **`onTokensRefrescados` / `actualizarTokens`** actualiza estado y `sessionStorage` de forma asíncrona respecto al render; el obtenedor podría seguir devolviendo el access **viejo** en el mismo tick — el reintento usaría un token stale.
- **Qué ve el caller:** la **`Response` del segundo intento** (`res2`). La primera (`res` con 401) no se devuelve si el refresh y el reintento tienen éxito.
- **Otro “Paso 3.4”** en este README (**Parseo JSON** más abajo) es un tema distinto (dominio / `parseJson`).

### Fallo refresh o segundo 401 — paso 3.5

- **Condiciones en `apiRequestAutenticado`** (`api-client.ts`): (a) **`ejecutarRefreshSingleFlight()`** devuelve **`null`** — refresh HTTP no OK, error de red al refrescar, sin **`refreshToken`**, etc.; (b) el **reintento** (paso 3.4) devuelve **`res2.status === 401`**.
- **Acción:** **`manejadores.onSesionInvalida()`** — en **`RegistroManejadoresSesion401`**: **`cerrarSesion()`** (estado + `sessionStorage`) y **`navigate('/login', { replace: true })`**.
- **Qué recibe el caller:** en (a) se devuelve la **`Response` del primer 401** (`res`); en (b) la del reintento (**`res2`**, sigue siendo 401). La UI debe usar helpers **tras autenticado**; con sesión ya cerrada, **`ProtectedLayout`** también redirige si hace falta.
- **Varias peticiones concurrentes** con 401 pueden invocar **`onSesionInvalida`** más de una vez; **`cerrarSesion`** es idempotente.

### UX de error — paso 3.6

- **Tras `await apiRequestAutenticado(…)`**, si hay que mostrar error por **`!response.ok`**, usar **`extraerMensajeErrorApiTrasAutenticado`** o **`throwIfApiResponseNotOkTrasAutenticado`** (`parse-error-response.ts`) — **no** **`extraerMensajeErrorApi`** / **`throwIfApiResponseNotOk`** “a secas” para recursos con sesión. Así un **401** final (sesión cerrada en paso **3.5**) **no** muestra el texto genérico de credenciales de **`FALLBACK_ERROR_API_POR_STATUS`** / **`parseApiError`** cuando lo correcto es callar o confiar en la redirección a **`/login`**.
- **Login y rutas sin refresh** siguen con **`parseApiError`** / **`extraerMensajeErrorApi`** — el **401** allí sí es credenciales u error definitivo (tabla **Política de errores HTTP**).
- **Pitfall — refreshes concurrentes sin cola:** varios **`POST /api/auth/refresh`** en paralelo pueden hacer que el backend **invalide o consuma** el refresh token de forma incompatible (p. ej. rotación estricta). El **single-flight** (**paso 3.2**, `ejecutarPromesaRefreshUnica`) evita **N** refreshes simultáneos por la misma oleada de **401**.

### Bootstrap (arranque)

- Tras montar **`AuthProvider`**, **`ejecutarBootstrapSesion`** (`auth-bootstrap.ts`): si el token de acceso tiene **`exp`** JWT vencido (margen 10 s) o falta access, **un** `POST /api/auth/refresh`; **no** se registran tokens en consola.
- **Sin `exp` legible** en el JWT → no se fuerza refresh al cargar (se espera **401** / F2.5).
- Error **HTTP** en refresh → **`cerrarSesion`**; error de **red** → se mantiene estado (reintento al usar la API).
- Un solo intento global por carga (evita doble llamada en React Strict Mode).
- **`sesionInicializada`**: `false` hasta terminar el bootstrap; lo usa **`ProtectedLayout`**.

### Rutas protegidas (F2.4 / React Router v6)

- **Fuente única de “¿logueado?”:** **`useAuth()`** → **`isAuthenticated`** (derivado de **`accessToken`** en el estado del **`AuthProvider`**; no hay otro flag paralelo).
- **`ProtectedLayout`** (`src/layouts/ProtectedLayout.tsx`): si **`!sesionInicializada`** → **`CargandoSesion`**; si **`!isAuthenticated`** → **`<Navigate to="/login" replace state={{ from: location }} />`**; si no, **`<Outlet />`**.
- En **`router.tsx`** (`createBrowserRouter` con **children** anidados): **`element: <ProtectedLayout />`** → hijos **`element: <AppLayout />`** con rutas **`/app`**, etc.
- **Rutas públicas — login:** **`RutaLoginPublica`** (`src/auth/RutaLoginPublica.tsx`) en **`/login`**: no exige token; si **`sesionInicializada`** y **`isAuthenticated`** → **`<Navigate to="/app" replace />`** (evita doble login).

### Layout raíz (F2 — paso 3)

- **`LayoutRaiz`** (`src/layouts/LayoutRaiz.tsx`): solo **`<Outlet />`**; reparte entre layout público y layout de app.
- **`PublicLayout`**: rutas **`/`** y **`/login`** — branding **ST** + título, enlace **Iniciar sesión** / **Inicio** (en login), **sin** menú de app; contenido con scroll.
- **`AppLayout`**: rutas **`/app`**, **`/tickets`**, **`/perfil`**, **`/demo/adjunto`** — shell completo (cabecera con **Salir** / usuario, **`nav` `aria-label="Principal"`**, **`<main id="contenido-principal">`** con **`max-w-6xl`** + **`overflow-y-auto`**; hueco para **`footer`** `shrink-0` como hermano de `<main>`).
- En **`router.tsx`**, bajo **`path: '/'`** + **`LayoutRaiz`**, hay **dos rutas pathless hermanas** (`PublicLayout` y **`ProtectedLayout`** → **`AppLayout`**) y **`path: '*'`** → `NotFoundPage` (sin layout de marca; 404 mínima).

### Cabecera (F2 — shell)

- **Público:** marca + enlace a **/**; derecha **Iniciar sesión** o **Inicio** si estás en **`/login`**.
- **App:** marca enlaza a **`/app`**; **Inicio público** (enlace a **`/`**); sesión o **Iniciar sesión**; **`nav`** solo en app (App, Tickets, Perfil, Demo adjuntos).
- Enlaces con **anillo de foco** visible (`focus-visible:ring`).

### Navegación (F2 — shell)

- **`ItemNavPrincipal`**: en **`AppLayout`**; **`NavLink`** con **`end`** por defecto (`true`).
- Rutas del menú coinciden con **`router.tsx`**; placeholders hasta F3+ usan **`ProximamentePagina`**.

## Cliente HTTP (pasos 2.5 y 2.6)

**Relación con paso 2.4:** timeouts por defecto (**`API_REQUEST_TIMEOUT_JSON_MS`**, **`API_REQUEST_TIMEOUT_ADJUNTO_MS`**) y contrato **`Response` / `ApiNetworkError`** aplican igual a **`apiRequest`** y **`apiRequestAutenticado`**. Bearer y pitfall **401 + parse** → **paso 2.4** y **paso 3.6** (helpers “tras autenticado”) + tabla **Política de errores HTTP** debajo.

### Política de errores HTTP (F3 — paso 0.3)

Regla: **no** mezclar el flujo de **refresh automático** (401 en rutas con sesión) con el tratamiento de errores de **login** u otras rutas **sin** ese interceptor.

| Situación | Llamada HTTP | Si `!response.ok` o error de parse de mensaje |
|-----------|--------------|-----------------------------------------------|
| **Login** (`POST /api/auth/login`), health u otra ruta **sin** Bearer de sesión | **`apiRequest`** (en código: **`solicitarLogin`** en `src/auth/ejecutar-login-api.ts` — **nunca** `apiRequestAutenticado`) | **`parseApiError`** o **`extraerMensajeErrorApi`** (y **`throwIfApiResponseNotOk`** si la política es lanzar). **Sin** refresh automático: un 401 aquí es credenciales / error definitivo. **429** en login: mensaje del JSON + **`mensajeReintento`** / **`Retry-After`** vía el mismo parser. |
| **Recursos con sesión** (tickets, adjuntos, etc.) | **`apiRequestAutenticado`** | Tras la **`Response` final** (pasos 3.1–3.5): **`extraerMensajeErrorApiTrasAutenticado`** o **`throwIfApiResponseNotOkTrasAutenticado`** (**paso 3.6**) — no mostrar “credenciales” genérico por un **401** acorde a cierre de sesión / login. |
| **Red / timeout** (sin `Response`) | — | Capturar **`ApiNetworkError`** (`api-network-error.ts`); mensaje distinto de errores HTTP con cuerpo. |

Implementación: `src/lib/parse-error-response.ts` (cabecera del módulo + helpers); `src/lib/api-client.ts` (`apiRequestAutenticado`).

- **`apiRequest`** (`src/lib/api-client.ts`) devuelve **`Response`** cuando hay respuesta HTTP (incluido `!ok`); **no** lanza por 4xx/5xx (paso 2.5).
- **`apiRequestAutenticado`**: mismo contrato que **`apiRequest`**, pero inyecta **`Authorization: Bearer`** con el access token actual. El token no se pasa en cada llamada: **`AuthProvider`** registra un obtenedor vía **`registrarObtenedorAccessTokenParaApi`** (`src/lib/api-auth-token.ts`). Rutas públicas (**login**, **`/api/auth/refresh`** con body, etc.) siguen usando **`apiRequest`** sin Bearer o con **`accessToken`** explícito cuando aplique.
- **401 → refresh (F2.5; pasos 3.1–3.5):** en **`apiRequestAutenticado`**, si la respuesta es **401** y la ruta **no** está en **`RUTAS_SIN_REFRESH_ANTE_401`** (véase **paso 3.1**), se hace **`POST /api/auth/refresh`** con **`refreshToken`** (`RefreshRequest`). **Concurrencia (paso 3.2):** **`ejecutarPromesaRefreshUnica`**. Tras **OK** → **3.3** **`onTokensRefrescados`** / **`actualizarTokens`**. **3.4** — **un** reintento con **`tokens.accessToken`**. **3.5** — si refresh **`null`** o **`res2.status === 401`** → **`onSesionInvalida`** (**`cerrarSesion`** + **`/login`** en **`RegistroManejadoresSesion401`**). Los manejadores se registran en **`LayoutRaiz`**. Detalles: **3.4**, **3.5**, **UX — paso 3.6** arriba.
- Si `!response.ok`, usar **`extraerMensajeErrorApi`** o **`throwIfApiResponseNotOk`** (`src/lib/parse-error-response.ts`).
- Si **`fetch` falla** (red, abort por timeout, etc.), **`apiRequest` lanza `ApiNetworkError`** (`src/lib/api-network-error.ts`): `reason` **`timeout`** vs **`network`** y mensajes distintos (paso 2.6).
- **`ApiHttpError`** (HTTP con cuerpo) sigue en `parse-error-response.ts`.
- **Paso 4.1 (parseo)** — **`parseApiError`** (`parse-error-response.ts`): solo parsea JSON si `Content-Type` indica JSON; mensaje principal desde `error` del cuerpo; `codigo` del cuerpo en `codigo` / `cuerpoParseado`. **`extraerMensajeErrorApi`** delega en `parseApiError`; **`throwIfApiResponseNotOk`** rellena `ApiHttpError.parsedBody` cuando hubo JSON parseado. *(Distinto del **paso 4.1** del checklist de logout — **Orden logout — paso 4.1** arriba.)*
- **401 vs UI (no mezclar; paso 3.6):** el access vencido se resuelve en **`apiRequestAutenticado`** antes de mostrar error. **`parseApiError`** / **`extraerMensajeErrorApi`** son para **401 definitivo** (p. ej. login). Tras **`apiRequestAutenticado`**, usar **`extraerMensajeErrorApiTrasAutenticado`** o **`throwIfApiResponseNotOkTrasAutenticado`** — **401** final → sin mensaje genérico en UI (sesión cerrada / login). **Criterio:** access expirado + refresh válido → petición **OK** sin error visible; refresh inválido → **logout** + **login** (sin depender de `parseApiError` para el 401 absorbido).
- **Paso 4.2 (parseo)** — Cabecera **`Retry-After`**: **`parsearRetryAfterSeconds`** (entero en segundos o fecha HTTP → segundos hasta reintentar; si no es parseable, se omite). Incluido en el resultado de **`parseApiError`** como `retryAfterSeconds` y en **`ApiHttpError.retryAfterSeconds`** al usar **`throwIfApiResponseNotOk`**. *(Distinto de **Robustez logout — paso 4.2** arriba.)*
- **Paso 4.3** — **429**: el mensaje principal sigue siendo el **`error` del JSON** cuando existe; si no, fallback neutro (*demasiados intentos…*), sin inventar detalles de email/contraseña. Con **`retryAfterSeconds`**, **`formatearMensajeReintentoRetry`** y el campo opcional **`mensajeReintento`** (“Intentá de nuevo en …” segundos o minutos si &gt; 60). También en **`ApiHttpError.mensajeReintento`**.
- **Paso 4.4** — Sin JSON o parse fallido: mapa **`FALLBACK_ERROR_API_POR_STATUS`** (401, 403, 404, 429, 500) y **`resolverMensajeFallbackErrorApi`** (cualquier **5xx** → mismo texto que 500; resto → *entrada inválida*).

## Paso 3.2 — Tipos de auth

### F3.1 — `LoginRequest` (paso 1.1)

| TypeScript (`LoginRequest`) | JSON | Go (`LoginInput`) |
|----------------------------|------|-------------------|
| `email` | `email` | `Email` `json:"email"` |
| `contraseña` | `contraseña` | `Contraseña` `json:"contraseña"` |

### LoginResponse (paso 1.2)

| TypeScript (`LoginResponse`) | JSON | Go (`LoginResponse`) |
|-----------------------------|------|----------------------|
| `accessToken` | `accessToken` | `AccessToken` `json:"accessToken"` |
| `refreshToken` | `refreshToken` | `RefreshToken` `json:"refreshToken"` |

### RefreshRequest y LogoutRequest (paso 1.3)

Mismo cuerpo JSON en ambos endpoints: un solo campo **`refreshToken`**. En Go, **`RefreshInput`** y **`LogoutInput`** son structs distintos pero con el mismo tag `json:"refreshToken"`.

| TypeScript | JSON | Go |
|------------|------|-----|
| **`RefreshRequest`** `refreshToken` | `refreshToken` | **`RefreshInput`** `RefreshToken` `json:"refreshToken"` |
| **`LogoutRequest`** `refreshToken` | `refreshToken` | **`LogoutInput`** `RefreshToken` `json:"refreshToken"` |

- **`RefreshRequest`** / **`LogoutRequest`** (`src/types/auth.ts`): coinciden con **`RefreshInput`** / **`LogoutInput`** en `auth_handler.go`.

### UsuarioSesion y `establecerSesion` (paso 1.4)

- **Siempre** se guardan **`accessToken`** y **`refreshToken`** (reducer + `sessionStorage`). **`usuario`** (`UsuarioSesion`: hoy solo **`email`**) es **opcional** pero recomendado tras login para la cabecera.
- **Login:** tras **`POST /api/auth/login`** OK, llamar **`establecerSesion({ accessToken, refreshToken, usuario: { email } })`** donde **`email`** es el mismo valor enviado en **`LoginRequest.email`** (no hay perfil en la respuesta JSON del backend).
- **Refresh** (`actualizarTokens`): el backend solo devuelve tokens; el **email mostrado se conserva** del estado / storage (no se pierde al rotar tokens).
- **Pitfall — JSON de login:** el backend usa **`contraseña`** (`LoginInput` en Go), **no** `password`. El cuerpo debe ser idéntico al contrato (`email` + `contraseña`).

## Paso 3.3 — Dominio (API)

Interfaces en `src/types/` alineadas a `backend/internal/domain/types.go` (tags JSON camelCase). IDs como `string` (UUID); fechas como `string` ISO 8601 (`time.Time` en Go). Enums como uniones de literales (`EstadoTicket`, `RolUsuario`, `TipoSolicitud`, `TipoNotificacion`).

| Archivo | Contenido |
|--------|-------------|
| `usuario.ts` | `Usuario`, `RolUsuario` |
| `ticket.ts` | `Ticket`, `EstadoTicket`, `TipoSolicitud` |
| `mensaje.ts` | `Mensaje` |
| `notificacion.ts` | `Notificacion`, `TipoNotificacion` |
| `departamento.ts` | `Departamento` |
| `adjunto.ts` | `Adjunto` (metadatos; sin cuerpo binario) |

## Paso 3.4 — Parseo JSON

*(Numeración distinta del checklist de auth: **reintento 401** = **paso 3.4**; **fallo / logout forzado** = **paso 3.5** — secciones en autenticación arriba.)*

- **`parseJsonDesconocido`** / **`parseJson`** (`src/lib/parse-json.ts`): leen `response.json()` y, si falla la decodificación, lanzan **`ApiJsonParseError`**. Sin segundo argumento, `parseJson` devuelve el valor como `T` (MVP: confiar en el backend). Con **`validar: (data: unknown) => T`** podéis comprobar campos obligatorios o lanzar si el shape no coincide. El cuerpo de la `Response` solo se consume una vez; para combinar con ramas de error, usar **`response.clone()`**.

## Paso 1.5 — Verificación manual (proxy y `joinApiPath`)

### A) Proxy dev: `GET /api/health` vía Vite (3000 → 8080)

1. Arrancar la **API** en el puerto 8080 (p. ej. `docker compose` o `go run` desde `backend/`).
2. Arrancar el front: `npm run dev`.
3. Opción **consola del navegador** (con la app abierta en `http://localhost:3000`):

   ```js
   fetch('/api/health').then((r) => console.log(r.status, r.ok))
   ```

   Debe mostrar `200 true` si el proxy y el backend responden.

   Para probar la misma URL que usa el código con base vacía:

   ```js
   const { joinApiPath } = await import('/src/config/api-base-url.ts')
   fetch(joinApiPath('/api/health')).then((r) => console.log(r.status))
   ```

4. Opción **terminal** (Vite y API ya en marcha):

   ```powershell
   npm run verify:proxy
   ```

   Comprueba `http://localhost:3000/api/health` y muestra el código HTTP (esperado **200**).

### B) Base URL absoluta (sin proxy de ruta)

1. En `frontend/.env` poner por ejemplo: `VITE_API_BASE_URL=https://otro-host` (sin barra final; el host debe servir el mismo API).
2. Reiniciar `npm run dev` (Vite solo lee `.env` al arrancar).
3. En consola del navegador:

   ```js
   const { joinApiPath } = await import('/src/config/api-base-url.ts')
   console.log(joinApiPath('/api/health'))
   ```

   Debe imprimir `https://otro-host/api/health`. Las peticiones `fetch` irán a ese host (CORS debe permitir el origen `http://localhost:3000` en la API).
4. Volver a `VITE_API_BASE_URL=` vacío para el flujo habitual con proxy.
