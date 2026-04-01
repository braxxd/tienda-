# Fase 4 — Pruebas de rate limit y validación en staging (pasos 13–14)

Documento complementario de [fase4-login-rate-limit.md](./fase4-login-rate-limit.md) (pasos 13–14; orden **A→B** y **Redis** en pasos 15–16 del doc principal). Incluye fragmentos para el runbook, pruebas con `curl` y checklist de staging (alineado con [fase2-pruebas-staging.md](./fase2-pruebas-staging.md)).

---

## 13. Documentar y probar (paso 13)

### Valores de ejemplo (runbook)

Alinead estos números con vuestro paso 11 (edge holgado o igual a la app; cuidado con NAT).

| Capa | Parámetro (ejemplo) | Significado orientativo |
|------|---------------------|-------------------------|
| **App** | `LOGIN_RATE_LIMIT_MAX=10` | Máximo de `POST /api/auth/login` por IP en la ventana (ventana deslizante en memoria). |
| **App** | `LOGIN_RATE_LIMIT_WINDOW=15m` | Duración de la ventana (`time.ParseDuration` en Go). |
| **Nginx** | `rate=10r/m` + `burst=20` | ~10 req/min sostenidas con ráfagas; **no** es la misma semántica que la ventana deslizante de 15m de la app — ajustar a mano. |
| **Traefik** | `average: 10`, `period: 15m`, `burst: 15` | Ejemplo conceptual; validar en la versión instalada. |

En el runbook debéis registrar: **producto**, **ruta** (`POST /api/auth/login` o prefijo), **clave** (IP), **números** edge + app, y **cabeceras** / `TRUST_PROXY_HEADERS` (paso 12).

### Fragmento Nginx (referencia — rate + proxy hacia API)

```nginx
limit_req_zone $binary_remote_addr zone=login_rl:10m rate=10r/m;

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
```

Tras configurar **real_ip** (paso 12), `$remote_addr` / `$binary_remote_addr` deben reflejar al **cliente**, no al balanceador, para que `limit_req` cuente por usuario real.

### Cómo probar con curl (app directa, sin proxy)

Con la API en `http://localhost:8080` y limitador activo (`LOGIN_RATE_LIMIT_MAX` &gt; 0), repetir login hasta superar el máximo:

```bash
# Ajustar -H "Content-Type: application/json" y el body según vuestro entorno
for i in $(seq 1 15); do
  echo "--- $i ---"
  curl -sS -o /tmp/rl_body.txt -w "HTTP %{http_code}\n" \
    -X POST "http://localhost:8080/api/auth/login" \
    -H "Content-Type: application/json" \
    -d '{"email":"admin@local.test","contraseña":"demo"}'
  head -c 200 /tmp/rl_body.txt; echo
done
```

**Qué comprobar:**

- Tras agotar el cupo: código **429** (API Go) y cuerpo JSON `{"error":"…","codigo":429}`; cabecera **`Retry-After`** (segundos).
- Antes del límite: **200** con tokens (credenciales válidas) o **401** (credenciales inválidas) según el caso — lo importante es que **429** aparezca solo por volumen, no por sustituir el 401 de login fallido.

**Windows (PowerShell)** — usar **`curl.exe`** (incluido en Windows 10+) para ver el código HTTP sin que errores 4xx/5xx corten el script:

```powershell
1..15 | ForEach-Object {
  Write-Host "--- $_ ---"
  curl.exe -sS -w "`nHTTP %{http_code}`n" `
    -X POST "http://localhost:8080/api/auth/login" `
    -H "Content-Type: application/json" `
    -d '{"email":"admin@local.test","contraseña":"demo"}'
}
```

En **PowerShell 7+** podéis usar `Invoke-WebRequest` con `-SkipHttpErrorCheck` si preferís.

### Códigos HTTP según capa

| Origen | Código típico | Notas |
|--------|---------------|--------|
| **API Go** (middleware `LoginRateLimit`) | **429** | JSON estándar de error + `Retry-After`. |
| **Nginx** `limit_req` + `limit_req_status 429` | **429** | Cuerpo suele ser HTML por defecto salvo que personalicéis `error_page`. |
| **Algunos CDN / WAF / balanceadores** | **429**, **503** o **403** | Depende del producto y de la plantilla de respuesta. Documentad en vuestro runbook el código **real** en staging. |

Si el edge devuelve **503** en lugar de 429, el frontend o las pruebas deben tratar “demasiadas peticiones” según lo que devuelva vuestro proveedor.

---

## 14. Staging (paso 14)

Objetivo: desplegar las **mismas reglas** (o equivalentes) que en producción en un **entorno de staging** con la **misma cadena**: TLS, proxy, WAF si aplica, y cabeceras de IP (paso 12).

### Checklist

1. **Topología** — Mismo producto o familia que prod (Nginx, Traefik, Cloudflare delante del origen, etc.); ver [fase2-pruebas-staging.md](./fase2-pruebas-staging.md) §1.
2. **IP real** — Verificar que logs del edge y de la API muestran IPs de cliente distintas (no solo la del balanceador) cuando probáis desde dos redes o dos dispositivos.
3. **Flujo normal** — `POST …/api/auth/login` con usuario válido → **200** y tokens; `POST …/refresh` y uso del frontend sin 429 inesperado.
4. **429 controlado** — Desde **una** IP, superar el umbral solo en login → **429** (o el código que documente el edge) **sin** bloquear rutas que no debían caer bajo la misma regla (p. ej. si limitaste solo `/login`, comprobar que `refresh` sigue OK).
5. **NAT** — Si podéis, simular varios usuarios legítimos detrás de la misma IP (paso 11): el umbral no debe dejar la oficina entera fuera tras un error razonable de configuración.
6. **Regresión** — Health (`GET /api/health`), CORS y subida de adjuntos con los timeouts del proxy alineados con [despliegue.md](./despliegue.md).
7. **Dos capas (soporte)** — Si hay edge delante, en una prueba de bloqueo anotar si la respuesta viene de **A** o de **B** (código/cuerpo/cabeceras; paso 15 en la doc principal).

Registrar en el runbook la **URL base de staging**, fecha de la prueba y cualquier desviación respecto a prod (p. ej. límites más altos en staging).

---

Volver a política, edge, orden A→B y roadmap Redis: [fase4-login-rate-limit.md](./fase4-login-rate-limit.md) (incluye pasos 15–16).
