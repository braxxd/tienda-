# Fase 4 — Política de rate limit en login (aplicación)

## Objetivo

Limitar intentos a `POST /api/auth/login` **por dirección IP** en la app (pasos 1–5) y, en el edge, producto (9), reglas (10), umbrales (11), IP real (12), pruebas y staging (13–14), orden A→B y soporte (15), roadmap Redis/réplicas (16); ver `despliegue.md` y [fase4-rate-limit-pruebas-staging.md](./fase4-rate-limit-pruebas-staging.md).

## Política definida (Paso 1)

| Concepto | Valor por defecto | Variable de entorno |
|----------|-------------------|---------------------|
| Máximo de intentos por IP en la ventana | **10** | `LOGIN_RATE_LIMIT_MAX` |
| Ventana de tiempo (deslizante en implementación posterior) | **15 minutos** | `LOGIN_RATE_LIMIT_WINDOW` |
| Desactivar limitador en app | `LOGIN_RATE_LIMIT_MAX=0` | — |

- **Producción:** mantener predeterminados o endurecer (p. ej. 5 intentos / 15m) según riesgo y soporte.
- **Desarrollo / pruebas:** `LOGIN_RATE_LIMIT_MAX=0` desactiva el limitador en app (`NoopLimiter`); o subir el máximo (p. ej. `100`) sin desactivar del todo.

## Reglas de configuración

- Si `LOGIN_RATE_LIMIT_MAX` **no** se define: se usa **10**.
- Si `LOGIN_RATE_LIMIT_MAX` es **0**: el limitador en app queda **desactivado** (sin error).
- Si `LOGIN_RATE_LIMIT_MAX` **&lt; 0**: error en `config.Load()`.
- Si `LOGIN_RATE_LIMIT_MAX` **&gt; 0**: hace falta una ventana **&gt; 0**. Si `LOGIN_RATE_LIMIT_WINDOW` está vacío, se usa **15m**; si está definida y no es positiva, error.

Sintaxis de `LOGIN_RATE_LIMIT_WINDOW`: la de Go (`time.ParseDuration`), p. ej. `15m`, `1h`, `30s`.

## Mecanismo (paso 2)

- **Ventana deslizante** en memoria (no token bucket): encaja con “N intentos en M minutos” y es fácil de razonar.
- Por cada IP (clave), se guardan marcas de tiempo de intentos; en cada `Allow` se eliminan las anteriores a `ahora - window` (**limpieza**), luego si el recuento ≥ `max` se rechaza.
- **Mapa por IP:** si una IP deja de intentar, su entrada se reduce al recortar; no hay goroutine global de barrido (las claves pueden crecer con muchas IPs distintas; mitigar en edge con rate limit de red).

Implementación: `internal/ratelimit` (`SlidingWindowLoginLimiter`, `NoopLimiter`), middleware `LoginRateLimit` en la ruta `POST /api/auth/login`, **429** + `Retry-After` + mensaje genérico (`errores.ErrDemasiadosIntentos`).

## IP del cliente (paso 3)

- **Por defecto** (`TRUST_PROXY_HEADERS` ausente o distinto de `true`): la IP se toma solo de la conexión (`RemoteAddr`), ignorando `X-Forwarded-For` / `X-Real-IP` para que un atacante no pueda enviar una IP falsa.
- **Con proxy de confianza** (`TRUST_PROXY_HEADERS=true`): se usa `X-Real-IP` si es una IP válida; si no, el **primer** salto válido de `X-Forwarded-For` (separado por comas); si ninguno sirve, se vuelve a `RemoteAddr`.

Lógica compartida: `internal/netip.ClientIP`, usada por el middleware de login y por `Handler.ipCliente` (login, logout, auditoría de tickets/mensajes).

## Integración en el flujo (paso 4)

- **Solo** `POST /api/auth/login`: en `router.go`, `r.With(LoginRateLimit(...)).Post("/login", h.handleLogin)` — otras rutas no llevan este middleware.
- **Orden respecto a bcrypt:** la pila global (`CORS` → `Logging` → `Recover` → `RequireAuth`) no exige JWT en `/api/auth/*`. Para esa ruta, `RequireAuth` delega al siguiente handler sin coste de JWT. A continuación `LoginRateLimit` ejecuta `Allow(ip)` **sin leer el body**; si hay cupo, recién entonces corre `handleLogin` (parseo JSON → `Auth.Login` → bcrypt). Si no hay cupo, respuesta **429** + `Retry-After` y el handler **no** se invoca.
- **Arranque:** `cmd/api/main.go` construye el limiter (`LOGIN_RATE_LIMIT_MAX` &gt; 0 → ventana deslizante; `0` → `NoopLimiter`) y lo pasa a `NewRouter`.

```mermaid
flowchart LR
  subgraph global [Middleware global]
    CORS --> Log[Logging]
    Log --> Rec[Recover]
    Rec --> ReqA[RequireAuth]
  end
  ReqA --> RL[LoginRateLimit]
  RL -->|cupo OK| H[handleLogin]
  RL -->|429| Stop[Fin]
  H --> BC[bcrypt / BD]
```

## Respuesta 429 (paso 5)

- **Cuerpo:** mismo contrato que el resto de errores de la API: `Content-Type: application/json; charset=utf-8` y objeto `{"error": "<mensaje>", "codigo": 429}` (`handler.ErrorResponse` + `ResponderError` con `errores.ErrDemasiadosIntentos`).
- **Mensaje:** texto genérico (`MensajeParaCliente`): *"demasiados intentos, reintente más tarde"* — no menciona email, contraseña ni si el usuario existe (el 429 se emite **antes** del handler de login).
- **Cabecera:** `Retry-After` con entero en **segundos** (tiempo sugerido hasta poder reintentar), fijada en el middleware antes del cuerpo.

## Rate limit en el edge (paso 9)

Objetivo: **defensa en profundidad** — además del limitador en la app (pasos 1–5), un **reverse proxy, WAF o API gateway** delante puede frenar abuso antes de que llegue al proceso Go (menos CPU en bcrypt y menos ruido en logs).

### Despliegue de referencia en este repositorio

| Entorno | Topología |
|---------|-----------|
| **Local (`docker-compose.yml`)** | Cliente → API en `:8080` — **no** hay Nginx/Traefik en el compose; el rate limit relevante es el de la app. |
| **Producción (típico)** | Cliente → **TLS + proxy/WAF** → API — conviene limitar `POST /api/auth/login` también en el edge. |

Elegid **un** producto (o combinación) según dónde terminéis TLS y el tráfico:

| Situación | Opciones habituales |
|-----------|---------------------|
| VPS / máquina propia, una o varias instancias detrás de un proxy | **Nginx** o **Caddy** (terminación TLS + `proxy_pass` / `reverse_proxy`). |
| Kubernetes / Docker Swarm con ingress | **Traefik**, **Ingress-Nginx**, u otro ingress con rate limit. |
| CDN / DDoS / reglas gestionadas | **Cloudflare** (Rate limiting rules, WAF), **Fastly**, etc. |
| Nube “serverless API” o BaaS de API | **AWS API Gateway**, **Azure API Management**, **Google Cloud Endpoints** — throttling por clave o por IP según producto. |
| Solo balanceador L4/L7 en cloud | **ALB** (AWS) / **GLB** — a menudo **sin** rate limit por ruta fino; suele hacer falta **WAF** (p. ej. AWS WAF) o reglas en Cloudflare delante. |

No hay una única respuesta correcta: debe coincidir con **vuestro despliegue real**. Documentad en el runbook qué producto limita login y con qué números.

### Cabeceras e IP real del cliente (paso 12)

Objetivo: que **todos** los rate limits “por IP” (edge y app) usen la **IP del cliente**, no la del balanceador, CDN o pod intermedio.

**Problema típico:** sin configuración adicional, el primer proxy ve la conexión desde el balanceador; `limit_req` con `$binary_remote_addr` cuenta **una sola clave** para todo el mundo.

**Nginx** (`ngx_http_realip_module`): confiar solo en saltos conocidos y tomar la IP del cliente de una cabecera.

```nginx
# Sustituir por los CIDR de VUESTRO balanceador, red interna o rangos del CDN (p. ej. Cloudflare publicados).
set_real_ip_from 10.0.0.0/8;
set_real_ip_from 172.16.0.0/12;
set_real_ip_from 192.168.0.0/16;
# Tras Cloudflare u otro CDN, a veces se usa la cabecera que documenten (ej. CF-Connecting-IP):
# real_ip_header CF-Connecting-IP;
real_ip_header X-Forwarded-For;
real_ip_recursive on;
```

Tras esto, **`$remote_addr`** y **`$binary_remote_addr`** reflejan al cliente para **`limit_req`**, logs y `proxy_set_header X-Real-IP $remote_addr`. Mantened **`proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for`** hacia la API para no perder la cadena.

**Traefik / Ingress:** configurad **IPs de confianza** y reenvío de cabeceras según la documentación (`forwardedHeaders`, `trustedIPs`, etc.) para que el rate limit del propio Traefik y el tráfico hacia el backend lleven la IP correcta.

**Cloudflare (u otro CDN)** delante del origen: el origen suele ver la IP de Cloudflare; usad la cabecera que el proveedor indique para IP de cliente (**`CF-Connecting-IP`**, `True-Client-IP`, etc.) en `real_ip_header` o equivalente, y **`set_real_ip_from`** con los rangos oficiales del CDN.

**API Go (capa B):** si el proxy de confianza **escribe** `X-Forwarded-For` / `X-Real-IP` correctamente hacia la app, `TRUST_PROXY_HEADERS=true` (paso 3) para que el limitador en memoria y la auditoría usen la misma IP cliente. **No** activarlo si el tráfico puede llegar **directo** a la API sin sobrescribir cabeceras (riesgo de falsificación).

### Definir reglas (paso 10)

Objetivo: fijar en el **runbook** y en la configuración del edge las reglas **por IP** y el **alcance de URL** más estrecho posible.

| Dimensión | Regla |
|-----------|--------|
| **Clave** | **IP del cliente** (en el primer salto que vea el proxy: p. ej. `$binary_remote_addr` en Nginx; en CDN/WAF, la IP de cliente que documente el producto). Debe ser coherente con lo que la API interpretará como IP si usáis `TRUST_PROXY_HEADERS=true`. |
| **Método** | **`POST`**. No limitar GET u otros métodos en esa URL salvo que el producto lo exija de otra forma. |
| **Ruta (preferida)** | **`/api/auth/login`** — coincide con la ruta registrada en la API (`POST /api/auth/login`). Es el objetivo más preciso: solo intentos de login. |

**Si el producto no permite reglas por path exacto** y solo ofrece prefijo **`/api/auth/`** (o `/api/auth/*`):

- Ese prefijo cubre también **`POST /api/auth/refresh`** y **`POST /api/auth/logout`**. Un límite muy bajo puede afectar renovación de tokens o cierre de sesión masivo desde la misma IP (oficina, NAT).
- **Mitigaciones:** (1) umbral más alto para el prefijo que el que usaríais solo para login; (2) **varias reglas** — p. ej. Nginx: `location = /api/auth/login` con `limit_req` estricto y el resto de `/api/auth/` sin ese límite o con otro `zone`; (3) en WAF/CDN, reglas separadas por URI si la UI lo permite.

**Resumen:** *IP + POST + `/api/auth/login`* cuando sea posible; *prefijo `/api/auth/`* solo como segundo mejor opción, con conciencia de refresh/logout.

Los ejemplos del paso 9 siguientes asumen la **ruta preferida** (`POST` + `/api/auth/login`).

### Umbrales (paso 11)

Objetivo: decidir **números** (peticiones / ventana) en **edge** y en **app** sin bloquear por error a usuarios detrás de **NAT** (oficinas, campus, operadores móviles, CGNAT).

| Capa | Rol | Umbrales |
|------|-----|----------|
| **A — Edge** (proxy, WAF, CDN) | Corta **volumen** temprano: abuso masivo, escaneos, picos. | Pueden ser **iguales** a la app o **más holgados** (mayor límite o ventana más ancha). No es obligatorio que el edge sea más estricto que la app. |
| **B — App** (Go, `LOGIN_RATE_LIMIT_*`) | **Refina** la política de negocio (ventana deslizante por IP en `POST /api/auth/login`). | Suele ser la referencia de “cuántos intentos de login” permitís; el edge la complementa, no tiene que duplicarla al milímetro. |

**Defensa en profundidad:** el edge reduce carga y ruido antes del proceso; la app sigue aplicando su límite a quien pase el edge. Si solo existiera una capa con un umbral **muy bajo** por IP, un único NAT con muchos usuarios reales podría agotar el cupo para todos.

**Recomendaciones prácticas:**

1. **No** fijar como única defensa un límite tan bajo que una oficina con una IP pública quede bloqueada tras pocos errores de login de distintas personas.
2. Si la regla del edge aplica a **prefijo amplio** (paso 10), el umbral del edge debería ser **claramente más holgado** que el de login solo, o dividir reglas por URI.
3. **Probar** desde un escenario parecido a producción (misma IP para varios clientes de prueba) y revisar logs de **429** antes de endurecer.
4. Los números de los ejemplos del paso 9 (p. ej. `10` / `15m`) son **orientativos**; alineadlos con `LOGIN_RATE_LIMIT_MAX` y `LOGIN_RATE_LIMIT_WINDOW` del runbook, no al revés sin criterio.

### Referencias por producto (orientativas)

Los fragmentos de configuración son **ejemplos**; los valores concretos deben seguir la política del paso 11 (edge holgado o igual, app como refinamiento).

#### Nginx

`limit_req` por IP en la `location` del login (ajustar `rate`/`burst` al riesgo). Colocad **`set_real_ip_from` / `real_ip_header`** (paso 12) **antes** o en el mismo `http`/`server` para que la zona use la IP real.

```nginx
limit_req_zone $binary_remote_addr zone=login_rl:10m rate=10r/m;

server {
    # ...
    location = /api/auth/login {
        limit_req zone=login_rl burst=20 nodelay;
        limit_req_status 429;
        proxy_pass http://api_upstream;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Más ajustes de timeouts y body: [fase2-pruebas-staging.md](./fase2-pruebas-staging.md).

#### Traefik (v2)

Middleware de rate limit en el router que aplica solo a `POST` + path (ejemplo conceptual; validar claves en vuestra versión):

```yaml
# labels o YAML estático según instalación
http:
  middlewares:
    login-rl:
      rateLimit:
        average: 10
        period: 15m
        burst: 15
  routers:
    api-login:
      rule: "Method(`POST`) && Path(`/api/auth/login`)"
      middlewares:
        - login-rl
```

#### Caddy

El núcleo estable de Caddy no incluye siempre rate limiting avanzado; es habitual usar un **plugin** (p. ej. [caddy-ratelimit](https://github.com/mholt/caddy-ratelimit)) o reglas equivalentes. Configurad límites por IP en la ruta que hace `reverse_proxy` hacia la API.

#### Cloudflare

En el panel: **Security** → **WAF** / **Rate limiting rules**: regla para `POST` y URI path `/api/auth/login` (o el prefijo público de la API), umbral por IP en ventana de tiempo. Ventaja: filtra antes del origen.

#### AWS (resumen)

- **API Gateway:** throttling en etapa o uso de **usage plans** (cuotas por clave de API; login público suele ir por IP vía authorizer o reglas asociadas según diseño).
- **ALB solo:** no sustituye un rate limit por URL fino; combinad con **AWS WAF** (rate-based rules) o Cloudflare delante.

### Relación con la app

- **App + edge:** recomendable mantener el limitador en Go activo (`LOGIN_RATE_LIMIT_MAX` &gt; 0) aunque haya reglas en el proxy: si alguien alcanza la API por otra ruta o el edge se desvía, la política sigue aplicándose (umbrales: paso 11).
- **Solo edge, app en 0:** posible en entornos muy controlados; en general es más seguro **no** desactivar el de la app en producción, y más aún si el edge es el único límite y es agresivo por IP (riesgo NAT).

El **orden en que actúan** las capas y el tema **multi-réplica** se detallan en los pasos 15 y 16.

### Orden de efecto y soporte (paso 15)

En producción habitual el flujo es:

**Cliente → capa A (edge / CDN / WAF) → capa B (API Go).**

1. **Primero** se aplica lo configurado en **A** (si existe). Si A rechaza la petición, **no** llega al proceso Go: no hay bcrypt ni contador en B para esa solicitud.
2. **Si A deja pasar**, la petición alcanza **B** y allí se evalúa `LoginRateLimit` (memoria local del proceso, paso 2).

**Documentación para soporte:** dejad por escrito en el runbook que el login tiene **dos capas** de rate limit **independientes** (nombres, productos y umbrales de A y de B). Así se evita confusión cuando un usuario recibe bloqueo pero “en la API no cuadran” los intentos: puede ser **429/503 de A** (cuerpo distinto, a veces HTML) frente a **429 JSON de B** (paso 5).

**Qué registrar:** orden **A luego B**, valores numéricos de cada capa, y cómo distinguir en logs o cabeceras qué componente respondió (p. ej. cabecera `server`, ID de regla en CDN, traza en Nginx).

### Réplicas y Redis (futuro — paso 16)

Hoy el limitador **B** es **en memoria por instancia** (`internal/ratelimit`). Con **una réplica** de la API, la política `LOGIN_RATE_LIMIT_*` es coherente para toda la carga que llega a ese proceso.

Con **varias réplicas** detrás del mismo balanceador:

- Cada pod/proceso lleva su **propio** mapa por IP; un atacante puede repartir intentos entre instancias y **multiplicar** el número efectivo de intentos respecto al máximo pensado para “una” caja.
- La capa **A** (edge con almacén global del proveedor, o CDN) suele seguir siendo **una** vista unificada por IP cliente; puede compensar parcialmente, pero no sustituye por sí sola una política B clara si el tráfico puede **saltarse** A (red interna, otra entrada).

**Fase posterior (no implementada en este repo):**

| Opción | Idea |
|--------|------|
| **Confiar en A** | Endurecer o afinar solo el edge hasta migrar B a almacén compartido. |
| **Redis (u otro store)** | Mismo contador / ventana por IP para **todas** las réplicas (clave p. ej. por IP + ruta login, TTL alineado con `LOGIN_RATE_LIMIT_WINDOW`). |
| **Sticky por IP** | Mitigación débil: reparto fijo de clientes a instancias; no cubre bien ataques ni equilibrio. |

Cuando paséis a **escalado horizontal** de la API, abrid un ítem de roadmap: *limitador de login distribuido (Redis)* o decisión explícita de **depender solo de A** para el cupo global por IP.

**Pruebas (`curl`), valores en runbook y checklist de staging:** [fase4-rate-limit-pruebas-staging.md](./fase4-rate-limit-pruebas-staging.md) (pasos 13–14).

Detalle operativo del despliegue: [despliegue.md](./despliegue.md).
