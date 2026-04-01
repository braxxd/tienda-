# Fase 2 — Paso 3: Límites de producto que acotan los timeouts HTTP

Este documento fija **qué asumimos como negocio/UX** para que `ReadTimeout` y `WriteTimeout` del `http.Server` no corten casos válidos. La implementación está en `cmd/api/main.go`; el análisis de rutas sigue en [fase2-timeouts-analisis.md](./fase2-timeouts-analisis.md).

---

## 1. Tamaño máximo de adjunto (ya acotado en código)

| Concepto | Valor | Dónde |
|----------|--------|--------|
| Tope duro del multipart (rechazo temprano en handler) | **10 MiB** | `domain.AdjuntoLimiteMaximoAbsolutoBytes` → `internal/handler/adjunto_handler.go` |
| Texto / CSV | **256 KiB** | `domain.AdjuntoLimiteTextoBytes` |
| Imágenes (JPEG, PNG, GIF, WebP) | **5 MiB** | `domain.AdjuntoLimiteImagenBytes` |
| PDF y Office | **10 MiB** | `domain.AdjuntoLimiteDocumentoBytes` |

El **peor caso para tiempo de transferencia** es el archivo de **10 MiB** (PDF/Office o tope absoluto).

---

## 2. Tiempo máximo aceptable para completar una subida (UX + servidor)

Definimos dos capas: **transferencia en red** y **margen de producto**.

### 2.1 Perfil de red mínimo soportado (decisión de producto)

Asumimos que un usuario **válido** puede subir el adjunto máximo con un rendimiento efectivo de al menos **~512 kbps** en el túnel HTTP (payload útil, sin contar solo overhead teórico mínimo). Por debajo de eso la experiencia ya es muy mala; el producto no garantiza éxito en tiempo razonable.

### 2.2 Tiempo de transferencia del body (solo red, orden de magnitud)

Para **10 MiB** (83 886 080 bits) a **512 kbps** (512 000 b/s):

\[
T_{\mathrm{red}} \approx \frac{10 \times 1024 \times 1024 \times 8}{512\,000} \approx 164\ \text{s} \ (\approx 2{,}7\ \text{min})
\]

### 2.3 Margen UX y servidor (mismo orden que el análisis de rutas)

| Factor | Estimación usada para acotar |
|--------|------------------------------|
| Overhead multipart, TLS, retransmisiones, jitter | Incluido implícitamente al no apretar el cálculo al segundo |
| Procesamiento servidor: sniff, validación, disco, metadatos en BD, JSON de respuesta | **hasta ~1 min** en hardware razonable y disco no saturado |
| Pausas del cliente (pestaña en segundo plano, red móvil intermitente) | Buffer dentro del margen total elegido |

**Suma orientativa:** \( \approx 164\ \text{s} + 60\ \text{s} \approx 224\ \text{s} \).

### 2.4 Lectura del request: `ReadTimeout`

`ReadTimeout` limita el tiempo para leer **todo** el request (headers + body). Para **POST** de adjuntos, el cuello de botella es la **subida** del body hasta **10 MiB**.

**Conclusión de producto:** el tiempo máximo aceptable para que un usuario **complete una subida válida** queda acotado por la tabla anterior; el **mínimo recomendado** para no cortar ese perfil es **≈ 4 min**; se elige **5 min** para dar margen sobre 512 kbps y variabilidad real.

---

## 3. Descarga y elección de `WriteTimeout`

Para **GET** `/api/adjuntos/{id}` la respuesta puede ser hasta **10 MiB** servidos al cliente. El mismo perfil **512 kbps** y el mismo orden de magnitud de tiempo de transferencia aplican al **stream de salida**.

**Conclusión de producto:** `WriteTimeout` debe ser **al menos** del mismo orden que el tope de subida; usar el **mismo valor** que `ReadTimeout` evita que descargas válidas fallen mientras subidas siguen admitidas.

---

## 4. Valores cerrados (servidor HTTP)

Los predeterminados viven en `internal/config/config.go` y se aplican en `cmd/api/main.go` vía `config.Config`. Se pueden **sobrescribir sin recompilar** con `HTTP_READ_HEADER_TIMEOUT`, `HTTP_READ_TIMEOUT`, `HTTP_WRITE_TIMEOUT`, `HTTP_IDLE_TIMEOUT` (ver [despliegue.md](./despliegue.md)).

| Campo | Predeterminado | Ligado a límite de producto |
|--------|----------------|------------------------------|
| `ReadTimeout` | **5 min** | Subida completa hasta 10 MiB con margen sobre ~512 kbps + ~1 min servidor/UX |
| `WriteTimeout` | **5 min** | Descarga completa hasta 10 MiB, misma hipótesis de red |

`ReadHeaderTimeout` (10 s) e `IdleTimeout` (2 min) **no** dependen del tamaño de adjunto; se mantienen según [fase2-timeouts-analisis.md](./fase2-timeouts-analisis.md) y [despliegue.md](./despliegue.md).

---

## 5. Si cambian los límites de producto

1. **Subir el tamaño máximo de adjunto** → recalcular \(T_{\mathrm{red}}\) y, si hace falta, subir `ReadTimeout` / `WriteTimeout` y actualizar esta hoja y `despliegue.md`.
2. **Comprometer redes más lentas** (p. ej. garantizar 256 kbps) → 10 MiB solo en red puede acercarse o superar **5 min**; habría que **aumentar** timeouts o **bajar** tamaño máximo.
3. **Proxy delante** (nginx, etc.) → los timeouts del proxy deben ser **≥** los de la app; ver [despliegue.md](./despliegue.md).

4. **Staging** → repetir login y subida detrás del mismo tipo de proxy que en prod; ver [fase2-pruebas-staging.md](./fase2-pruebas-staging.md).

---

## Referencias rápidas en código

- Límites de tamaño: `internal/domain/adjunto_tipos_mime.go`
- Validación temprana en multipart: `internal/handler/adjunto_handler.go`
- Timeouts del servidor: `cmd/api/main.go` + `internal/config/config.go` (predeterminados; env opcional)
