# Despliegue — referencia operativa

## Despliegue local con Docker (recomendado para verificar el stack)

En la **raíz del repositorio** (donde está `docker-compose.yml`):

```powershell
docker compose up --build
```

O en segundo plano + comprobaciones automáticas (health + login):

```powershell
.\scripts\deploy-docker.ps1
```

| Servicio | URL / acceso |
|----------|----------------|
| API | `http://localhost:8080` — health: `GET /api/health` |
| PostgreSQL | `localhost:5432`, usuario `tickets`, contraseña `tickets`, base `sistema_tickets` |

**Primera vez** o tras cambiar migraciones: volumen de datos inicializado solo al crear la base. Para recrear desde cero:

```powershell
docker compose down -v
docker compose up --build
```

**Usuario de prueba** (solo con `AUTH_DEV_PLACEHOLDER=true` en compose): email `admin@local.test`, cualquier contraseña no vacía (p. ej. `demo`). **No usar ese flag en producción.**

**Sin Docker:** instalar Go y PostgreSQL, aplicar migraciones en orden (`scripts/run-migration.ps1` con `001`, `002`, `003`), copiar `backend/.env.example` a `.env`, rellenar variables y ejecutar `go run ./cmd/api` desde `backend/`, o desde `backend/`: `.\scripts\run-api.ps1` (carga `.env` y arranca la API).

**Diagnóstico de arranque:** con `LOG_DEBUG=true` en el entorno, `cmd/api/main.go` registra puerto, resumen de `DATABASE_URL` sin contraseña, longitud del JWT secret, CORS, directorio de adjuntos, timeouts HTTP, etc. No activar en producción si se busca poco ruido en logs.

**CORS (Fase 3):** si `CORS_ALLOW_CREDENTIALS=true`, `CORS_ORIGIN` debe ser un origen explícito (no `*`); si no, `config.Load()` falla. Si `JWT_SECRET` tiene menos de 32 bytes, se registra una **advertencia** en log (sin mostrar el valor).

Detalle: [fase3-cors-secretos.md](./fase3-cors-secretos.md).

**Rate limit login (Fase 4):** política por env `LOGIN_RATE_LIMIT_MAX` (predeterminado 10; `0` = desactivado en app) y `LOGIN_RATE_LIMIT_WINDOW` (predeterminado `15m`). [fase4-login-rate-limit.md](./fase4-login-rate-limit.md).

**Rate limit en el proxy / CDN (Fase 4, pasos 9–16):** el `docker-compose` del repo **no** incluye Nginx ni Traefik; en producción: producto (9), reglas (10), umbrales / NAT (11), IP real y `TRUST_PROXY_HEADERS` (12), pruebas y staging (13–14), **orden A→B y dos capas** para soporte (15), y **réplicas / Redis** como fase futura si B deja de ser fiable en memoria (16). Guías: [fase4-login-rate-limit.md](./fase4-login-rate-limit.md), [fase4-rate-limit-pruebas-staging.md](./fase4-rate-limit-pruebas-staging.md).

Archivos relevantes: `docker-compose.yml`, `backend/Dockerfile`, `deploy/postgres-docker-seed.sql`.

---

## Timeouts HTTP (`http.Server`)

Definidos en `cmd/api/main.go` desde `config.Config` (valores cargados en `config.Load()`). Los **predeterminados** coinciden con [fase2-limites-producto-timeouts.md](./fase2-limites-producto-timeouts.md) (10 MiB máx., perfil ~512 kbps, margen UX/servidor).

| Campo `http.Server` | Predeterminado | Variable de entorno (opcional) |
|---------------------|----------------|--------------------------------|
| `ReadHeaderTimeout` | **10 s** | `HTTP_READ_HEADER_TIMEOUT` |
| `ReadTimeout` | **5 min** | `HTTP_READ_TIMEOUT` |
| `WriteTimeout` | **5 min** | `HTTP_WRITE_TIMEOUT` |
| `IdleTimeout` | **2 min** | `HTTP_IDLE_TIMEOUT` |

Sintaxis de duración: la de Go (`time.ParseDuration`), p. ej. `10s`, `5m`, `2m`.

| Campo | Motivo |
|--------|--------|
| `ReadHeaderTimeout` | Mitiga Slowloris; banda típica 5–10 s en producción. |
| `ReadTimeout` | Lectura del request completo (p. ej. subida `multipart` hasta 10 MiB). |
| `WriteTimeout` | Envío de la respuesta (p. ej. `GET /api/adjuntos/{id}` con `ServeFile`). |
| `IdleTimeout` | Keep-alive entre peticiones del mismo cliente; mayor que `ReadHeader`. |

**Ajuste:** Si en producción aparecen cortes en subidas/descargas válidas, revisar [fase2-limites-producto-timeouts.md](./fase2-limites-producto-timeouts.md) y subir `HTTP_READ_TIMEOUT` / `HTTP_WRITE_TIMEOUT` (sin recompilar) o los predeterminados en `internal/config/config.go`. Si hay **reverse proxy** (nginx, etc.), revisar también `timeout`/`proxy_read_timeout`/`proxy_send_timeout` del proxy para que no sean menores que los de la app.

Análisis de rutas y **pruebas Paso 5** (login, adjunto grande, cliente lento): [fase2-timeouts-analisis.md](./fase2-timeouts-analisis.md). Script: `scripts/run-fase2-pruebas-timeouts.ps1`.

**Staging (Paso 6):** [fase2-pruebas-staging.md](./fase2-pruebas-staging.md) — mismo proxy/LB que prod si es posible; script `scripts/smoke-staging-fase2-timeouts.ps1` contra la URL pública.

**Staging — rate limit login (Fase 4, paso 14):** validar login, 429 y flujo normal con las reglas del edge desplegadas; [fase4-rate-limit-pruebas-staging.md](./fase4-rate-limit-pruebas-staging.md).

---

## Fase 7 — Cierre operativo (post-implementación)

Antes de dar por cerrada la puesta en producción: **smoke o carga mínima detrás del proxy** (timeouts + rate limit activos), **runbook** (502, caída de BD, migración fallida) y **plan de backup/restore** fuera del repo. Pasos detallados: [fase7-cierre-operativo.md](./fase7-cierre-operativo.md).
