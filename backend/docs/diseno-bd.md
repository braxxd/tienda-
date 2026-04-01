# Diseño de base de datos — Sistema de Tickets (PostgreSQL)

## Resumen de tablas

| Tabla | Propósito |
|-------|-----------|
| `departamentos` | Departamentos (Auditoría, Seguros, Imagen). Marca cuál es Imagen para Round Robin. |
| `usuarios` | Usuarios del sistema: rol, departamento, hash de contraseña local (bcrypt) opcional. |
| `tokens_refresh` | Persistencia de refresh tokens para renovar JWT (login propio o integración). |
| `tickets` | Solicitudes: tipo, descripción, creador, departamento, responsable, estado, fechas. |
| `mensajes` | Respuestas tipo chat dentro de cada ticket. |
| `adjuntos` | Archivos asociados al ticket o a un mensaje concreto. |
| `notificaciones` | Notificaciones internas (asignado, nueva respuesta, finalizado, cancelado). |
| `historial_estados` | Registro de cada cambio de estado del ticket (quién y cuándo). |
| `historial_reasignaciones` | Registro de reasignaciones (responsable anterior/nuevo, quién reasignó). |
| `auditoria` | Registro genérico de quién hizo qué y cuándo (login, altas de usuario, etc.). |

---

## 1. departamentos

Departamentos que pueden crear tickets (solicitantes) o atenderlos (Imagen).

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `id` | UUID PK | Identificador único. |
| `nombre` | VARCHAR(100) | Ej: "Auditoría", "Validación de Seguros", "Imagen". |
| `es_imagen` | BOOLEAN | `true` solo para el departamento Imagen (usado en Round Robin). |
| `creado_en` | TIMESTAMPTZ | Alta del registro. |

---

## 2. usuarios

Usuarios creados por el administrador, con rol y departamento.

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `id` | UUID PK | Identificador único. |
| `nombre` | VARCHAR(200) | Nombre del usuario. |
| `email` | VARCHAR(255) UNIQUE | Correo / login institucional. |
| `departamento_id` | UUID FK → departamentos | Departamento al que pertenece. |
| `rol` | ENUM | `administrador` \| `solicitante` \| `imagen`. |
| `activo` | BOOLEAN | Si puede usar el sistema. |
| `password_hash` | VARCHAR(255) NULL | Hash **bcrypt** de la contraseña (formato estándar con salt y cost). **Nunca** se almacena ni se expone la contraseña en claro. |
| `creado_en` | TIMESTAMPTZ | Alta del usuario. |
| `actualizado_en` | TIMESTAMPTZ | Última actualización. |

**Autenticación local (Fase 14):**

- Si `password_hash` es **NULL**, el usuario **no** tiene contraseña local: el login por email/contraseña debe **rechazarse** hasta que un administrador establezca un hash (p. ej. al crear o actualizar usuario con contraseña en una fase de API). No se asigna contraseña temporal por defecto en la migración; un entorno puede usar un script one-off si lo necesita.
- **API REST:** el campo `password_hash` **no** debe incluirse en respuestas JSON (listados ni detalle de usuario). Solo el backend lee la columna para validar login o para escribirla al definir/cambiar contraseña.

---

## 3. tokens_refresh

Persistencia de refresh tokens para renovar el JWT sin volver a validar contra LDAP/AD en cada renovación. Permite revocar sesiones y expiración.

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `id` | UUID PK | Identificador único. |
| `usuario_id` | UUID FK → usuarios | Usuario dueño del token. |
| `token_hash` | VARCHAR(64) | Hash del token (ej. SHA-256); no se guarda el token en claro. |
| `expira_en` | TIMESTAMPTZ | Fecha/hora de expiración del refresh token. |
| `revocado` | BOOLEAN | Si fue revocado (logout, cambio de contraseña, etc.). |
| `creado_en` | TIMESTAMPTZ | Fecha de emisión. |

**Uso:** al hacer login se emite JWT (corto) + refresh token (largo). El refresh token se guarda aquí (en hash). Para renovar el JWT, el cliente envía el refresh token; se comprueba hash, que no esté revocado y que no haya expirado; luego se puede emitir un nuevo par JWT + refresh (rotación opcional).

---

## 4. tickets

Cada solicitud al Departamento de Imagen (creador, departamento, responsable, estado).

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `id` | UUID PK | Identificador único. |
| `tipo_solicitud` | ENUM | Verificación estudio, Validación reporte, Anulación factura, etc. |
| `descripcion` | TEXT | Descripción obligatoria. |
| `usuario_creador_id` | UUID FK → usuarios | Quien crea el ticket. |
| `departamento_solicitante_id` | UUID FK → departamentos | Departamento del solicitante. |
| `responsable_id` | UUID FK → usuarios | Usuario Imagen asignado (Round Robin / reasignación). |
| `estado` | ENUM | `pendiente` \| `en_proceso` \| `finalizado` \| `cancelado`. |
| `fecha_creacion` | TIMESTAMPTZ | Creación (automático). |
| `fecha_cierre` | TIMESTAMPTZ NULL | Cuando se finaliza o cancela. |
| `creado_en` | TIMESTAMPTZ | Auditoría. |
| `actualizado_en` | TIMESTAMPTZ | Auditoría. |

**Criterio de cola para rol Imagen (Fase 12):** el servicio obtiene el id canónico con `ObtenerDepartamentoImagen`, comprueba que coincida con `usuarios.departamento_id` del usuario rol imagen y llama al repositorio con ese id. En SQL: `tickets` con `INNER JOIN usuarios` (responsable), `WHERE usuarios.departamento_id = <ese id>` y `responsable_id IS NOT NULL`. No debe confundirse con `departamento_solicitante_id`.

---

## 5. mensajes

Conversación tipo chat: una fila por cada respuesta dentro de un ticket.

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `id` | UUID PK | Identificador único. |
| `ticket_id` | UUID FK → tickets | Ticket al que pertenece. |
| `usuario_id` | UUID FK → usuarios | Quien escribe el mensaje. |
| `contenido` | TEXT | Contenido del mensaje. |
| `creado_en` | TIMESTAMPTZ | Fecha/hora del mensaje. |

---

## 6. adjuntos

Archivos (imágenes o documentos) asociados al ticket o a un mensaje.

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `id` | UUID PK | Identificador único. |
| `ticket_id` | UUID FK → tickets | Siempre asociado a un ticket. |
| `mensaje_id` | UUID FK → mensajes NULL | Si va en un mensaje concreto; NULL si es adjunto al crear el ticket. |
| `nombre_archivo` | VARCHAR(255) | Nombre original del archivo. |
| `ruta_almacenamiento` | VARCHAR(500) | Ruta en disco o en almacenamiento. |
| `tipo_mime` | VARCHAR(100) | Ej: application/pdf, image/jpeg. |
| `tamano_bytes` | BIGINT | Tamaño en bytes. |
| `subido_por_id` | UUID FK → usuarios | Quien subió el archivo. |
| `creado_en` | TIMESTAMPTZ | Fecha de subida. |

---

## 7. notificaciones

Notificaciones internas (in-app); no se envían correos.

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `id` | UUID PK | Identificador único. |
| `usuario_id` | UUID FK → usuarios | Destinatario de la notificación. |
| `ticket_id` | UUID FK → tickets | Ticket relacionado. |
| `tipo` | ENUM | `asignado` \| `nueva_respuesta` \| `finalizado` \| `cancelado`. |
| `leida` | BOOLEAN | Si el usuario ya la vio. |
| `creado_en` | TIMESTAMPTZ | Cuándo se generó. |

---

## 8. historial_estados

Trazabilidad de cambios de estado del ticket.

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `id` | UUID PK | Identificador único. |
| `ticket_id` | UUID FK → tickets | Ticket afectado. |
| `estado_anterior` | ENUM | Estado previo (NULL si es el primer estado). |
| `estado_nuevo` | ENUM | Estado después del cambio. |
| `usuario_id` | UUID FK → usuarios | Quien realizó el cambio. |
| `creado_en` | TIMESTAMPTZ | Momento del cambio. |

---

## 9. historial_reasignaciones

Trazabilidad de reasignaciones de responsable (por administrador u otra regla).

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `id` | UUID PK | Identificador único. |
| `ticket_id` | UUID FK → tickets | Ticket reasignado. |
| `responsable_anterior_id` | UUID FK → usuarios NULL | Responsable antes (NULL si primera asignación). |
| `responsable_nuevo_id` | UUID FK → usuarios | Nuevo responsable. |
| `usuario_reasigno_id` | UUID FK → usuarios | Quien hizo la reasignación (ej. administrador). |
| `creado_en` | TIMESTAMPTZ | Momento de la reasignación. |

---

## 10. auditoria

Registro genérico de acciones para trazabilidad y seguridad: quién hizo qué y cuándo. Permite consultas por usuario, tipo de acción, entidad afectada y rango de fechas.

| Columna | Tipo | Descripción |
|---------|------|-------------|
| `id` | UUID PK | Identificador único. |
| `usuario_id` | UUID FK → usuarios NULL | Quien realizó la acción. NULL si no hay usuario (ej. intento de login fallido). ON DELETE SET NULL para conservar el registro si se borra el usuario. |
| `tipo_accion` | VARCHAR(80) | Código de la acción. Ej: `login_exitoso`, `login_fallido`, `logout`, `usuario_creado`, `usuario_actualizado`, `usuario_desactivado`, `ticket_creado`, etc. |
| `entidad` | VARCHAR(50) NULL | Entidad afectada: `usuario`, `ticket`, `departamento`, `sistema`. |
| `entidad_id` | UUID NULL | ID del registro afectado (opcional). |
| `detalles` | JSONB NULL | Datos extra: IP, user-agent, email intentado, campos modificados, motivo, etc. |
| `creado_en` | TIMESTAMPTZ | Momento en que ocurrió la acción. |

**Ejemplos de uso:** login exitoso/fallido, logout, creación/actualización de usuarios, desactivación de usuario, intentos de acceso no autorizado. No sustituye a `historial_estados` ni `historial_reasignaciones`, que siguen siendo la fuente de verdad por ticket.

---

## Enums

- **rol_usuario:** `administrador`, `solicitante`, `imagen`
- **estado_ticket:** `pendiente`, `en_proceso`, `finalizado`, `cancelado`
- **tipo_solicitud:** `verificacion_estudio`, `validacion_reporte`, `anulacion_factura`, `validacion_seguro`, `correccion_administrativa`, `otro`
- **tipo_notificacion:** `asignado`, `nueva_respuesta`, `finalizado`, `cancelado`

---

## Análisis de normalización

### 1NF (Primera forma normal)

- **Cumplimiento:** Sí en todas las tablas.
- No hay grupos repetitivos; cada columna es atómica y hay una PK definida (`id` UUID) en cada tabla.

### 2NF (Segunda forma normal)

- **Cumplimiento:** Sí en todas las tablas.
- Todas las tablas tienen clave primaria simple (`id`). No hay dependencias parciales (no hay atributos que dependan solo de parte de la clave).

### 3NF (Tercera forma normal)

- **Cumplimiento:** Sí, con una redundancia controlada.
- No hay dependencias transitivas no deseadas: los atributos no clave dependen solo de la clave primaria (o de FKs que referencian a su propia PK en la otra tabla).

**Casos revisados:**

| Tabla | Observación |
|-------|-------------|
| **departamentos** | Correcto. `nombre` y `es_imagen` dependen solo de `id`. |
| **usuarios** | Correcto. `departamento_id` es FK; no se duplica nombre del departamento. |
| **tickets** | **Redundancia intencional:** `departamento_solicitante_id` podría derivarse de `usuario_creador_id` → `usuarios.departamento_id`, pero se guarda para **instantánea histórica**: si el usuario cambia de departamento, el ticket debe seguir mostrando el departamento solicitante en el momento de creación. Aceptable y recomendable para auditoría. |
| **mensajes** | Correcto. Solo dependen de `id` y FKs. |
| **adjuntos** | **Redundancia opcional:** cuando `mensaje_id` no es NULL, `ticket_id` es derivable vía `mensajes.ticket_id`. Se mantiene `ticket_id` siempre para: (1) adjuntos a nivel ticket (`mensaje_id` NULL) y (2) consultas por ticket sin JOIN a `mensajes`. Redundancia controlada y útil. |
| **notificaciones** | Correcto. |
| **historial_estados** | Correcto. |
| **historial_reasignaciones** | Correcto. |
| **auditoria** | Correcto. Registro append-only; no clave foránea a entidad_id (entidades diversas). |

### Conclusión

- El diseño está **bien normalizado** (1NF, 2NF y 3NF respetadas).
- Las únicas “redundancias” son **intencionales**: snapshot del departamento en `tickets` y `ticket_id` en `adjuntos` para consultas y claridad. No generan anomalías de actualización inesperadas y mejoran trazabilidad y rendimiento.

---

## Triggers

### ¿Hacen falta triggers?

**Sí, pero solo para reglas que no dependen del contexto de la petición (usuario en sesión, IP, etc.).**

| Regla | ¿Trigger o aplicación? | Motivo |
|-------|------------------------|--------|
| **actualizado_en** en `usuarios` y `tickets` | **Trigger** | Siempre debe ser NOW() en cada UPDATE. Un trigger evita olvidarlo en la app. |
| **fecha_cierre** en `tickets` cuando `estado` pasa a `finalizado` o `cancelado` | **Trigger** | Regla pura de datos: no depende de quién hace la petición. |
| **historial_estados** (insertar al cambiar `tickets.estado`) | **Aplicación** | Necesita `usuario_id` (quién hizo el cambio). Eso viene del JWT/sesión; en trigger habría que usar una variable de sesión que la app setee antes del UPDATE, lo que acopla mucho. Mejor que el servicio en Go haga el INSERT en la misma transacción que el UPDATE. |
| **historial_reasignaciones** (insertar al cambiar `tickets.responsable_id`) | **Aplicación** | Igual: necesita `usuario_reasigno_id`. Mejor en aplicación. |
| **notificaciones** (crear al asignar, nueva respuesta, etc.) | **Aplicación** | Lógica compleja: a quién notificar, qué mensaje. La app ya tiene el contexto. |
| **auditoria** (login, altas de usuario, etc.) | **Aplicación** | Necesita IP, user_agent, tipo de acción; el trigger no tiene acceso al request. |

### Triggers implementados (migración 002)

- **usuarios:** `BEFORE UPDATE` → `NEW.actualizado_en = NOW()`.
- **tickets:** `BEFORE UPDATE` → `NEW.actualizado_en = NOW()`; y si `NEW.estado` es `finalizado` o `cancelado` y `fecha_cierre` es NULL, `NEW.fecha_cierre = NOW()`.

Los historiales (`historial_estados`, `historial_reasignaciones`) se rellenan desde la aplicación en la misma transacción que el UPDATE del ticket.

---

## Relaciones (resumen)

- Un **departamento** tiene muchos **usuarios**.
- Un **usuario** puede tener muchos **tokens_refresh** (sesiones activas).
- Un **usuario** crea muchos **tickets**; un **ticket** tiene un creador y un responsable.
- Un **ticket** tiene muchos **mensajes** y muchos **adjuntos** (y opcionalmente adjuntos por mensaje).
- Un **ticket** genera **notificaciones** para usuarios.
- Un **ticket** tiene filas en **historial_estados** y **historial_reasignaciones**.
- Las filas de **auditoria** pueden referenciar a un **usuario** (`usuario_id`); `entidad` y `entidad_id` son informativos (no FK) para poder auditar cualquier tipo de recurso.
