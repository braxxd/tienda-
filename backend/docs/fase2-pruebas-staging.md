# Fase 2 — Paso 6: Pruebas en staging (recomendado)

Objetivo: validar que **login** y **subida de adjuntos** funcionan con la **misma topología** que producción (TLS, reverse proxy, balanceador, WAF), porque esos saltos añaden **latencia**, **buffering** y **timeouts propios** que pueden ser **más restrictivos** que los de la API Go.

---

## 1. Alinear el entorno con producción

| Aspecto | Qué comprobar |
|---------|----------------|
| Proxy / LB | Mismo producto o misma familia de reglas (nginx, Caddy, Traefik, ALB, Cloudflare, etc.). |
| TLS | Misma terminación (si en prod el certificado está en el proxy, en staging igual). |
| Ruta | Misma URL base pública (`https://api-staging…`) que usará el frontend, no solo IP directa al contenedor. |
| Body size | Límite del proxy ≥ **11 MiB** (margen sobre adjunto máx. 10 MiB + multipart). |
| Timeouts del proxy | **≥** que `HTTP_READ_TIMEOUT` / `HTTP_WRITE_TIMEOUT` de la app (predeterminado **5 min** cada uno). |

Si el proxy corta antes que la app, verás **502/504** o conexión cerrada aunque los valores en `config` sean correctos.

---

## 2. Referencia rápida: nginx

Ajustar según vuestro `server` / `location` que enruta a la API:

```nginx
# Tamaño del body (subida multipart)
client_max_body_size 11m;

# Deben ser >= timeouts de la app (5m por defecto)
proxy_connect_timeout 60s;
proxy_send_timeout    360s;
proxy_read_timeout    360s;

# Si usáis buffering y subidas grandes, a veces ayuda:
proxy_request_buffering off;
```

Tras cambiar nginx: `nginx -t` y recargar. Documentar los valores finales en vuestro runbook de despliegue.

**Otros productos:** buscad equivalentes a *request timeout*, *idle timeout*, *max body* (p. ej. ALB *idle timeout*, Azure App Gateway, etc.).

---

## 3. Checklist manual en staging

1. **Login**  
   `POST {BASE}/api/auth/login` con JSON `email` / `contraseña` → **200**, cuerpo con `accessToken` y `refreshToken`. Latencia razonable (registrad un valor orientativo).

2. **Subida grande**  
   Usuario con acceso a un ticket de prueba. `POST {BASE}/api/tickets/{id}/adjuntos` con `multipart/form-data`, campo `archivo`, PDF **cerca de 10 MiB** (mismo orden que Paso 5 local) → **201**. Si falla por tiempo, medir si el corte viene del proxy (504) o de la app.

3. **Descarga (opcional)**  
   `GET {BASE}/api/adjuntos/{id}` con el token del mismo usuario → **200** y stream completo.

4. **Registro**  
   Anotar: fecha, BASE usada, versión de la API, valores efectivos de `HTTP_*` en staging y timeouts del proxy.

---

## 4. Script reproducible

Desde el directorio `backend/`:

```powershell
$env:STAGING_API_BASE = "https://api-staging.ejemplo.com"
$env:STAGING_EMAIL = "usuario@ejemplo.com"
$env:STAGING_PASSWORD = "..."
$env:STAGING_TICKET_ID = "uuid-del-ticket-de-prueba"
.\scripts\smoke-staging-fase2-timeouts.ps1
```

- Sin `STAGING_TICKET_ID` solo ejecuta **login** (y comprueba que la cadena hasta la API responde).
- Con ticket, genera un PDF de prueba (~tamaño configurable) y sube.

Detalle de variables: comentarios al inicio de `scripts/smoke-staging-fase2-timeouts.ps1`.

---

## 5. Cuándo subir números

| Síntoma | Dónde mirar primero |
|---------|---------------------|
| 504 / *gateway timeout* en subidas largas | Timeouts del **proxy** vs `HTTP_READ_TIMEOUT` / `HTTP_WRITE_TIMEOUT`. |
| 413 / *payload too large* | `client_max_body_size` (nginx) u equivalente. |
| Corte solo detrás del LB, no en local directo | **Idle timeout** del balanceador &lt; duración de la subida. |
| Todo OK en staging directo pero mal por URL pública | Diferencia de **ruta** (CDN/WAF intermedio). |

Ajuste recomendado: primero **igualar o superar** en el proxy los valores de la app; solo después subir las variables `HTTP_*` si el cuello de botella es realmente el proceso Go.

---

## Enlaces

- Límites de producto y justificación de 5 min: [fase2-limites-producto-timeouts.md](./fase2-limites-producto-timeouts.md).
- Pruebas locales (Paso 5): [fase2-timeouts-analisis.md](./fase2-timeouts-analisis.md).
- Variables `HTTP_*`: [despliegue.md](./despliegue.md).
