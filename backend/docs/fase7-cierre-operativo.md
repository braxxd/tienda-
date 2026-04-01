# Fase 7 — Cierre operativo (post-implementación)

**Objetivo:** dejar el sistema **listo para producción real**: validación detrás del mismo tipo de proxy que en prod, procedimientos de incidente documentados y plan de continuidad de datos fuera del código.

Documentación relacionada: [despliegue.md](./despliegue.md), timeouts [fase2-pruebas-staging.md](./fase2-pruebas-staging.md), rate limit [fase4-rate-limit-pruebas-staging.md](./fase4-rate-limit-pruebas-staging.md).

---

## A. Prueba de carga mínima o smoke detrás del proxy

Ejecutar en **staging** (o pre-prod) con la **misma cadena** que producción: TLS, reverse proxy, timeouts de proxy ≥ app, `LOGIN_RATE_LIMIT_*` y reglas del edge activas según [fase4-login-rate-limit.md](./fase4-login-rate-limit.md).

| Paso | Acción | Criterio de éxito |
|------|--------|-------------------|
| **A1** | Definir la **URL base pública** (no IP directa al contenedor) y guardarla en el runbook. | URL documentada; coincide con la que usará el frontend. |
| **A2** | `GET {BASE}/api/health` vía HTTPS y a través del proxy. | **200** y cuerpo coherente con el despliegue. |
| **A3** | `POST {BASE}/api/auth/login` con credenciales válidas de prueba. | **200**; tokens presentes; latencia razonable. |
| **A4** | Repetir login desde la **misma IP** hasta superar el límite (app y/o edge). | **429** (o código documentado para el edge); flujo normal **sin** 429 antes de tiempo en refresh u otras rutas si están excluidas. |
| **A5** | Una petición autenticada ligera (p. ej. listado o recurso de prueba) con JWT válido. | **200** (o 204/404 esperado); confirma proxy + JWT + BD. |
| **A6** | (Opcional) Subida de adjunto cercana al límite de tamaño si el producto lo usa. | **201**; sin **502/504** por timeouts del proxy más cortos que la app. |
| **A7** | (Carga mínima) Herramienta tipo `k6`, `hey`, `ab` o script propio: N usuarios concurrentes bajos (p. ej. 5–10) durante 1–2 min solo sobre rutas permitidas en el entorno de prueba. | Sin tasa de error inesperada; CPU/memoria estables; revisar logs de app y proxy. |

**Registro:** fecha, versión desplegada (imagen/commit), resultados A2–A7 y cualquier ajuste hecho a timeouts o rate limit.

---

## B. Runbook operativo (incidentes)

Copiad esta estructura a vuestro **runbook interno** (wiki, Notion, etc.); los pasos son orientativos — adaptad contactos, herramientas y proveedor cloud.

### B1. Si aparece **502 Bad Gateway** (o 504)

| Paso | Acción |
|------|--------|
| 1 | Confirmar si el fallo es **solo** vía URL pública o también **directo** al servicio (salto de red interna). |
| 2 | Revisar **salud del upstream** (contenedor/VM de la API): ¿proceso vivo?, ¿puerto escuchando?, ¿reinicios recientes? |
| 3 | Revisar **logs del reverse proxy** (Nginx, Traefik, etc.): `upstream timed out`, `connection refused`, certificado. |
| 4 | Comparar **timeouts del proxy** con `HTTP_READ_TIMEOUT` / `HTTP_WRITE_TIMEOUT` de la app ([despliegue.md](./despliegue.md)). |
| 5 | Revisar **logs de la API** (errores, panic, OOM). |
| 6 | Si hay **varias réplicas**, comprobar si el balanceador marca algún backend caído. |
| 7 | Escalar según severidad (rollback de versión, escalar réplicas, ventana de comunicación a usuarios). |

### B2. Si la **base de datos cae** o la API responde **503** / “BD no disponible”

| Paso | Acción |
|------|--------|
| 1 | `GET /api/health`: si responde **503** con mensaje de BD, el pool no puede ejecutar `SELECT 1`. |
| 2 | Verificar **PostgreSQL**: instancia arriba, disco, conexiones máximas, firewall entre app y BD. |
| 3 | Validar **`DATABASE_URL`** (credenciales, host, puerto, SSL) en el entorno del proceso que falla. |
| 4 | Revisar **logs de Postgres** y métricas (CPU, I/O, bloqueos). |
| 5 | Restaurar servicio o **conmutar** a réplica de lectura solo si el diseño lo contempla (la API actual asume una URL primaria). |
| 6 | Tras recuperación, comprobar health y un **login** de smoke. |

### B3. Si una **migración SQL falla** (despliegue o CI)

| Paso | Acción |
|------|--------|
| 1 | **No** asumir estado parcial: leer el error completo (SQLSTATE, transacción abortada). |
| 2 | Identificar **qué migración** (`001`, `002`, …) y si se aplicó en **transacción** (recomendado: migración atómica o rollback documentado). |
| 3 | En entorno compartido: **parar** nuevos despliegues que dependan del mismo esquema hasta resolver. |
| 4 | Restaurar desde **backup** previo a la migración si el esquema quedó inconsistente (ver sección C). |
| 5 | Corregir script o datos, probar en **copia** de la BD, volver a ejecutar con procedimiento acordado (mantenimiento, ventana). |
| 6 | Documentar en el runbook la **causa raíz** y si hace falta migración **reparable** idempotente en el futuro. |

---

## C. Backup de BD y prueba de restore (plan del proyecto)

**No vive en este repositorio:** definid política, herramienta y calendario en el **plan de proyecto** o documentación de infraestructura.

| Paso | Qué definir |
|------|-------------|
| **C1** | **Frecuencia** de backup (p. ej. diario + WAL/archive si requisito RPO estricto). |
| **C2** | **Ubicación** cifrada (otra región/cuenta; no solo el mismo disco que el servidor). |
| **C3** | **Retención** (días/semanas) y quién puede borrar o restaurar. |
| **C4** | **Procedimiento de restore** documentado (comandos `pg_restore` / `psql` o flujo del proveedor gestionado). |
| **C5** | **Prueba periódica** (p. ej. trimestral): restaurar en un entorno **aislado**, comprobar integridad y que la API arranca contra esa copia (smoke). |
| **C6** | Comprobar que los **secretos** del backup (usuario de replicación/restauración) están en el gestor de secretos, no en el repo. |

---

## Checklist final “listo para producción”

- [ ] Smoke A2–A6 (como mínimo) ejecutado **detrás del proxy** con timeouts y rate limit como en prod.
- [ ] Runbook B1–B3 publicado y revisado con el equipo de guardia.
- [ ] Backup + restore **planificados** y al menos **una** prueba de restore documentada (C5).
- [ ] Variables sensibles y `JWT_SECRET` rotación acordadas; sin `AUTH_DEV_PLACEHOLDER` en prod.

---

Volver a referencia general: [despliegue.md](./despliegue.md).
