# Fase 3 — CORS y secretos en configuración

Objetivo: `config.Load()` y arranque alineados con la política de seguridad (Fase 1): CORS con credenciales coherente, JWT fuerte, y documentación clara dev/prod.

---

## Pasos de la fase (checklist)

1. **CORS con credenciales**  
   Si `CORS_ALLOW_CREDENTIALS=true`, el navegador exige un origen concreto; `Access-Control-Allow-Origin: *` con `Allow-Credentials: true` es inválido en la especificación.  
   **Implementación:** en `config.Load()`, si credenciales están activas y `CORS_ORIGIN` es `*`, devolver error y no arrancar.

2. **Origen CORS normalizado**  
   Recortar espacios en `CORS_ORIGIN` para no aceptar valores ambiguos.

3. **JWT_SECRET corto (advertencia)**  
   No rechazar arranque (compatibilidad con entornos existentes), pero registrar en log un aviso si la longitud en bytes es menor al umbral recomendado (32), **sin imprimir el secreto**.  
   **Implementación:** en `cmd/api/main.go` tras `Load()` exitoso.

4. **Constante documentada**  
   Umbral en `internal/config/fase3.go` como `JWTSecretLongitudMinimaRecomendadaBytes`.

5. **`.env.example`**  
   Secciones o comentarios que distingan **desarrollo** vs **producción** (CORS, JWT, `AUTH_DEV_PLACEHOLDER`, `LOG_DEBUG`).

6. **Pruebas**  
   Test unitario de `Load()` con `CORS_ALLOW_CREDENTIALS=true` y `CORS_ORIGIN=*` → error.

7. **Despliegue Docker**  
   Si en `docker-compose` se activara `CORS_ALLOW_CREDENTIALS` con `*`, fallaría; mantener credenciales en `false` o origen explícito.

---

## Referencias en código

| Qué | Dónde |
|-----|--------|
| Validación CORS + credenciales | `internal/config/config.go` (`Load`) |
| Advertencia JWT | `cmd/api/main.go` (`main`) |
| Umbral bytes JWT | `internal/config/fase3.go` |
| Tests | `internal/config/config_test.go` |

Documentación operativa: [despliegue.md](./despliegue.md).
