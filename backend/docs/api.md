# API REST — Sistema de tickets

Base URL: `http://<host>:<puerto>` (rutas bajo el prefijo `/api`).

Autenticación: header `Authorization: Bearer <access_token>` en rutas protegidas (excepto login, refresh, logout, departamentos públicos y health).

---

## Tickets cerrados (Fase 10)

Un ticket se considera **cerrado** cuando su estado es `finalizado` o `cancelado`.

En ese caso:

| Método | Ruta | Comportamiento |
|--------|------|----------------|
| `POST` | `/api/tickets/{id}/mensajes` | Responde **400 Bad Request** con cuerpo JSON: `{"error": "No se pueden agregar mensajes a un ticket cerrado", "codigo": 400}` |
| `POST` | `/api/tickets/{id}/adjuntos` | Responde **400 Bad Request** con cuerpo JSON: `{"error": "No se pueden adjuntar archivos a un ticket cerrado", "codigo": 400}` |
| `POST` | `/api/tickets/{id}/mensajes/{mensajeId}/adjuntos` | Igual que adjuntos al ticket: **400** si el ticket está cerrado |

La comprobación se aplica **después** de validar permisos (creador, responsable, administrador o miembro Imagen en cola del departamento; lectura de mensajes con el mismo criterio que `GET /api/tickets/{id}`), de modo que usuarios no autorizados reciben **403** y no el mensaje de ticket cerrado.

---

## Adjuntos — tipos de archivo (lista blanca)

En `POST /api/tickets/{id}/adjuntos` y `POST /api/tickets/{id}/mensajes/{mensajeId}/adjuntos`, el campo de formulario `archivo` debe incluir un `Content-Type` permitido (el cliente multipart suele enviarlo automáticamente). Si falta o no está en la lista, la API responde **400** con un mensaje descriptivo.

Tipos admitidos (constantes en `domain/adjunto_tipos_mime.go`): imágenes `image/jpeg`, `image/png`, `image/gif`, `image/webp`; `application/pdf`; texto `text/plain`, `text/csv`; Office: Word (`.doc` / `.docx`), Excel (`.xls` / `.xlsx`), PowerPoint (`.ppt` / `.pptx`) con los MIME estándar correspondientes.

**Tamaño máximo por tipo** (el servidor normaliza el MIME y aplica el límite correspondiente; si se supera → **400** con mensaje que indica el máximo):

| Categoría | Límite (configurable en dominio) |
|-----------|----------------------------------|
| Texto (`text/plain`, `text/csv`) | 256 KiB |
| Imágenes (JPEG, PNG, GIF, WebP) | 5 MiB |
| PDF y Office | 10 MiB |

Toda petición con parte `archivo` mayor que **10 MiB** (tope absoluto) se rechaza con **400** genérico de entrada inválida antes de procesar el tipo.

El servidor **inspecciona los primeros bytes** del archivo (magic bytes) y comprueba coherencia con el `Content-Type` declarado; si no coincide (p. ej. PDF enviado como imagen), responde **400** con mensaje explícito. Para ZIP (OOXML) y OLE (Office binario) se valida la cabecera del contenedor y se conserva el MIME de negocio declarado cuando es válido.

---

## Creación de tickets (Fase 12)

En `POST /api/tickets`:

- **Solicitante:** `departamentoSolicitanteId` en el body **se ignora**. El servidor asigna siempre el `departamento_id` del usuario autenticado (más seguro que confiar en el cliente). Si el usuario no tiene departamento asignado, la API responde **400** con mensaje descriptivo.
- **Administrador:** `departamentoSolicitanteId` es **obligatorio** (UUID válido); puede indicar el departamento solicitante del ticket (p. ej. alta en nombre de un área).

La capa de servicio sigue validando coherencia creador/departamento para roles no administrador como defensa adicional.

---

## Formato de errores

Las respuestas de error suelen seguir:

```json
{
  "error": "mensaje legible para el cliente",
  "codigo": 400
}
```

El campo `codigo` coincide con el código HTTP de la respuesta.

---

## Referencia rápida de rutas

| Área | Prefijo |
|------|---------|
| Salud | `GET /api`, `GET /api/health` |
| Auth | `POST /api/auth/login`, `refresh`, `logout` |
| Usuarios | `/api/usuarios` (admin) |
| Departamentos | `GET /api/departamentos`, `GET /api/departamentos/{id}` |

### Usuarios (admin) — contraseña

- **`POST /api/usuarios`**: en el JSON incluir **`contraseña`** o **`password`** (uno obligatorio; si se envían ambos deben ser iguales). Política: mínimo **8 caracteres**, al menos **una letra** y **un número**, máximo **72 bytes** (límite bcrypt). El servidor guarda solo el hash; **nunca** devuelve `password_hash` ni la contraseña en claro (`password_hash` va con `json:"-"` y las respuestas omiten el hash en memoria).
- **`PUT /api/usuarios/{id}`**: campos opcionales **`nuevaContraseña`** y/o **`password`** (mismo valor si van ambos). Si **no** se envían, el hash anterior no se modifica. Si se envían, se valida la misma política y se sustituye el hash.
| Tickets | `/api/tickets`, `/api/tickets/{id}`, estado, reasignar, mensajes, adjuntos |
| Adjuntos | `GET /api/adjuntos/{id}` |
| Notificaciones | `/api/notificaciones` |
| Auditoría | `GET /api/auditoria` (solo administrador) |

Para el diseño de datos y tablas, ver [diseno-bd.md](./diseno-bd.md).

---

## Auditoría

| Método | Ruta | Autenticación |
|--------|------|----------------|
| `GET` | `/api/auditoria` | `Authorization: Bearer <access_token>` obligatorio; rol **administrador** |

Lista paginada del log de auditoría (`items`, `total`, `limit`, `offset`). La ruta pasa por el mismo stack que el resto de `/api` (CORS, logging, JWT); la comprobación de administrador se hace en el handler y en el servicio.

### Query (todos opcionales)

| Parámetro | Descripción |
|-----------|-------------|
| `usuario_id` | UUID del usuario que originó el evento |
| `tipo_accion` | Valor conocido (ej. `login`, `alta_usuario`, `crear_ticket`, `cambiar_estado`, `reasignar`, `crear_mensaje`; ver `domain/auditoria_tipos.go`) |
| `entidad` | Filtro por nombre de entidad |
| `entidad_id` | Filtro por id de entidad |
| `fecha_desde` | Inicio del rango: RFC3339 o `YYYY-MM-DD` (UTC, inicio de día si solo fecha) |
| `fecha_hasta` | Fin del rango: RFC3339 o `YYYY-MM-DD` (UTC; solo fecha = fin de ese día inclusive) |
| `limit` | Tamaño de página (1–100; por defecto 50) |
| `offset` | Desplazamiento (≥ 0) |
| `page` | Número de página (≥ 1; por defecto 1) |
| `page_size` | Tamaño cuando se usa `page` (1–100; por defecto 50) |

No se deben mezclar `page` / `page_size` con `limit` / `offset` en la misma petición (**400**).

### Códigos HTTP

| Código | Cuándo |
|--------|--------|
| **200** | Lista devuelta correctamente |
| **400** | Filtros o paginación inválidos: UUID de `usuario_id` incorrecto, `tipo_accion` desconocido, fechas mal formateadas, `fecha_desde` posterior a `fecha_hasta`, mezcla `page`/`page_size` con `limit`/`offset`, `limit`/`page`/`page_size`/`offset` fuera de rango, u otros errores de validación (cuerpo JSON con `error` descriptivo y `codigo`: 400) |
| **401** | Sin token, token inválido o expirado (middleware `RequireAuth`) |
| **403** | Usuario autenticado pero **no** administrador (`no autorizado` en JSON) |
| **405** | Método distinto de `GET` (`método no permitido`) |
| **500** | Error interno (sin detalles sensibles en el cuerpo) |

### Respuesta 200

```json
{
  "items": [ { "id": "...", "usuarioId": "...", "tipoAccion": "login", ... } ],
  "total": 123,
  "limit": 50,
  "offset": 0
}
```

`total` es el número de filas que cumplen el filtro (sin paginación).
