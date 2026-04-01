# Fase 2 — Timeouts HTTP: Análisis (Paso 1)

## Ubicación del http.Server

**Archivo:** `cmd/api/main.go` — valores desde `config.Config` (`internal/config/config.go`, `Load()`).

**Estado:** `http.Server` con los cuatro timeouts; predeterminados documentados; opcional tunear por env (Fase 2, paso 4).

---

## Clasificación de rutas por tiempo de respuesta esperado

### Rutas rápidas (< 1 segundo típico)

| Método | Ruta | Operación |
|--------|------|-----------|
| `POST` | `/api/auth/login` | Validación bcrypt + JWT (rápido) |
| `POST` | `/api/auth/refresh` | Validación token + nuevo JWT |
| `POST` | `/api/auth/logout` | Revocación token en BD |
| `GET` | `/api/health` | Ping a BD |
| `GET` | `/api/usuarios` | Lista usuarios (sin adjuntos) |
| `GET` | `/api/usuarios/{id}` | Un usuario |
| `GET` | `/api/departamentos` | Lista departamentos |
| `GET` | `/api/tickets` | Lista tickets (sin adjuntos) |
| `GET` | `/api/tickets/{id}` | Un ticket |
| `GET` | `/api/tickets/{id}/mensajes` | Mensajes del ticket |
| `GET` | `/api/notificaciones` | Notificaciones del usuario |
| `GET` | `/api/auditoria` | Log de auditoría (paginado) |
| `POST` | `/api/tickets` | Crear ticket (solo JSON) |
| `POST` | `/api/tickets/{id}/mensajes` | Crear mensaje (solo texto) |
| `POST` | `/api/usuarios` | Crear usuario (solo JSON) |
| `PUT` | `/api/usuarios/{id}` | Actualizar usuario (solo JSON) |
| `PATCH` | `/api/tickets/{id}/estado` | Cambiar estado (solo JSON) |
| `PATCH` | `/api/tickets/{id}/reasignar` | Reasignar (solo JSON) |

**Nota:** Estas rutas procesan JSON pequeño o consultas simples. Los timeouts globales (`ReadTimeout` 5 min, etc.) las cubren sin problema.

---

## Paso 2 — Valores elegidos (implementados en `cmd/api/main.go`)

| Campo / config | Predeterminado | Criterio |
|----------------|----------------|----------|
| `ReadHeaderTimeout` (`cfg.HTTPReadHeaderTimeout`) | **10 s** | Tope del rango 5–10 s recomendado en prod; `HTTP_READ_HEADER_TIMEOUT`. |
| `ReadTimeout` (`cfg.HTTPReadTimeout`) | **5 min** (predeterminado) | Acotado en [fase2-limites-producto-timeouts.md](./fase2-limites-producto-timeouts.md). Sobrescribible con `HTTP_READ_TIMEOUT`. |
| `WriteTimeout` (`cfg.HTTPWriteTimeout`) | **5 min** (predeterminado) | Misma hipótesis para descargas. `HTTP_WRITE_TIMEOUT`. |
| `IdleTimeout` (`cfg.HTTPIdleTimeout`) | **2 min** | Keep-alive entre peticiones; `HTTP_IDLE_TIMEOUT`. |

Si más adelante se sube el límite de tamaño de adjuntos o se detectan timeouts en clientes legítimos, revisar [fase2-limites-producto-timeouts.md](./fase2-limites-producto-timeouts.md), estos valores y el proxy delante del servicio.

---

### Rutas lentas (pueden tardar varios segundos o minutos)

#### 1. Subida de adjuntos (POST con multipart/form-data)

| Método | Ruta | Límite máximo | Operación |
|--------|------|---------------|-----------|
| `POST` | `/api/tickets/{id}/adjuntos` | **10 MiB** (documentos) | Subir archivo al ticket |
| `POST` | `/api/tickets/{id}/mensajes/{mensajeId}/adjuntos` | **10 MiB** (documentos) | Subir archivo a mensaje |

**Límites por tipo:**
- **Texto/CSV:** 256 KiB
- **Imágenes (JPEG, PNG, GIF, WebP):** 5 MiB
- **PDF y Office (Word, Excel, PowerPoint):** 10 MiB
- **Máximo absoluto:** 10 MiB

**Operaciones que pueden tardar:**
1. **Lectura del body multipart** (cliente → servidor): depende del tamaño y velocidad de red.
   - Ejemplo: 10 MiB a 1 Mbps ≈ **80 segundos** solo en upload.
   - Ejemplo: 10 MiB a 10 Mbps ≈ **8 segundos**.
2. **Validación de contenido** (sniffing de magic bytes): rápido (< 1s).
3. **Escritura a disco** (`uploadDir`): depende de I/O del servidor.
   - Ejemplo: 10 MiB a 100 MB/s ≈ **0.1 segundos**.
4. **Inserción en BD** (metadatos): rápido (< 1s).
5. **Respuesta JSON** (servidor → cliente): rápido (< 1s).

**Tiempo total estimado en red lenta:** hasta **2-3 minutos** para un archivo de 10 MiB en conexión de 1 Mbps.

**Archivos relevantes:**
- Handler: `internal/handler/adjunto_handler.go` (líneas 18-46, 48-77)
- Límites: `internal/domain/adjunto_tipos_mime.go` (líneas 26-29)
- Servicio: `internal/service/adjunto_service.go` (método `Subir`)

---

#### 2. Descarga de adjuntos (GET con streaming)

| Método | Ruta | Límite máximo | Operación |
|--------|------|---------------|-----------|
| `GET` | `/api/adjuntos/{id}` | Hasta **10 MiB** | Descargar archivo completo |

**Operaciones que pueden tardar:**
1. **Lectura de disco** (`os.Stat` + `http.ServeFile`): rápido si el archivo está en cache del OS.
2. **Streaming al cliente** (servidor → cliente): depende del tamaño y velocidad de red.
   - Mismo cálculo que subida: hasta **2-3 minutos** para 10 MiB en red lenta.

**Archivos relevantes:**
- Handler: `internal/handler/adjunto_handler.go` (líneas 97-116)
- Servicio: `internal/service/adjunto_service.go` (método `ObtenerParaDescarga`)

---

## Resumen para configuración de timeouts

### ReadHeaderTimeout
- **Propósito:** Mitigar Slowloris (ataque que envía headers muy lentamente).
- **Recomendación:** **5-10 segundos** (suficiente para headers normales, corta conexiones maliciosas).
- **Afecta a:** Todas las rutas (incluidas subidas, pero solo la parte de headers).

### ReadTimeout
- **Propósito:** Tiempo máximo para leer el request completo (headers + body).
- **Recomendación:** **≥ 3-5 minutos** (para permitir subidas de 10 MiB en redes lentas).
- **Afecta a:** Subidas de adjuntos (multipart body grande).

### WriteTimeout
- **Propósito:** Tiempo máximo para escribir la respuesta completa.
- **Recomendación:** **≥ 3-5 minutos** (para permitir descargas de 10 MiB en redes lentas).
- **Afecta a:** Descargas de adjuntos (streaming de archivo grande).

### IdleTimeout (opcional)
- **Propósito:** Tiempo en keep-alive esperando el siguiente request.
- **Recomendación:** **30-60 segundos** (balance entre reutilización de conexiones y liberación de recursos).
- **Afecta a:** Conexiones HTTP/1.1 persistentes.

---

## Próximos pasos (Fase 2)

1. ✅ **Paso 1:** Análisis de rutas y localización del servidor.
2. ✅ **Paso 2:** Valores elegidos (tabla arriba).
3. ✅ **Paso 3:** Límites de producto que acotan timeouts ([fase2-limites-producto-timeouts.md](./fase2-limites-producto-timeouts.md)).
4. ✅ **Paso 4:** `http.Server` con `ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout`, `IdleTimeout` desde `config.Config`; ajuste opcional por variables de entorno (ver `despliegue.md`).
5. ✅ **Paso 5:** Pruebas locales obligatorias (ver sección siguiente).
6. ✅ **Paso 6:** Pruebas en staging recomendadas ([fase2-pruebas-staging.md](./fase2-pruebas-staging.md), script `smoke-staging-fase2-timeouts.ps1`).
7. ✅ Documentación operativa en `docs/despliegue.md` (incluye variables de entorno de timeouts).

---

## Paso 5 — Pruebas locales obligatorias (implementadas)

| Prueba | Qué valida | Cómo ejecutarla |
|--------|------------|------------------|
| Cliente lento sin headers completos | Tras `ReadHeaderTimeout` la conexión se cierra (endurecimiento; en el test se usa **400 ms** para no alargar CI). | `go test -v ./cmd/api/...` |
| Login | `POST /api/auth/login` completa con **200** y JWT (latencia típica en local). | Incluida en test de integración siguiente. |
| Subida ~máximo | PDF de **~10 MiB − 2 KiB** vía `multipart` contra un **`http.Server`** con los mismos timeouts que producción; debe responder **201** (no cortar por `ReadTimeout`). | `TEST_DATABASE_URL=... go test -tags=integration -v ./internal/handler/... -run TestFase2_LoginYAdjuntoGrande_HTTPTimeouts -timeout 15m` |
| Atajo | Ambas en orden | `.\scripts\run-fase2-pruebas-timeouts.ps1` (desde `backend/`) |

**Notas:** La subida grande se omite con `go test -short`. Si no hay `TEST_DATABASE_URL`, el test de integración hace `Skip` pero el test de `cmd/api` sigue siendo obligatorio en cada CI/local.

---

## Paso 6 — Pruebas en staging (recomendado)

Objetivo: repetir **login** y **subida ~grande** usando la **URL pública** de staging (mismo proxy/LB/TLS que en producción si es posible), porque el proxy puede imponer timeouts o límites de body **más bajos** que la API.

| Acción | Referencia |
|--------|------------|
| Checklist y nginx | [fase2-pruebas-staging.md](./fase2-pruebas-staging.md) |
| Humo automatizado (curl) | `scripts/smoke-staging-fase2-timeouts.ps1` |
| Ajuste de números | Variables `HTTP_*` en la app + timeouts/`client_max_body_size` en el proxy (tabla en el doc de staging) |
