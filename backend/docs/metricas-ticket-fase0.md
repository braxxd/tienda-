# Métricas de ticket — Fase 0 (alineación)

Definiciones de producto compartidas entre documentación y código. Ver `internal/domain` (`EsTicketCerrado`, `EsTicketSinAsignar`).

---

## Paso A1 — «Sin asignar»

**Definición (una frase):** un ticket está **sin asignar** cuando **`responsable_id` es NULL** en base de datos **y** el ticket **no está cerrado**, es decir, su `estado` **no** es `finalizado` ni `cancelado` (equivalente a: está en `pendiente` o `en_proceso`).

**Notas:**

- Un ticket **cerrado** (`finalizado` / `cancelado`) **no** cuenta como sin asignar aunque `responsable_id` sea NULL (caso anómalo o histórico).
- En código, la condición «no cerrado» usa `EsTicketCerrado` / `!EsTicketCerrado` para mantener una sola definición de «cerrado».

---

## Paso A2 — «Vencido» y «próximo a vencer»

### Estado del modelo (BD / API)

- No existe hoy un campo **`fecha_vencimiento`**, **SLA** ni plazo contractual por ticket.
- Sí existen **`fecha_creacion`** (TIMESTAMPTZ, índice en BD), **`fecha_cierre`**, **`creado_en`**, **`actualizado_en`** en la entidad `Ticket`.

### Estrategia elegida (solo una para empezar): **B — reglas proxy**

No se pospone el concepto a una migración futura para el dashboard inicial: se definen **umbrales de antigüedad** desde **`fecha_creacion`** (no desde `creado_en`).

**Importante:** estas reglas **no son un SLA contractual**; son **alertas operativas** por antigüedad. Cuando se agregue SLA o `vence_en` en dominio + migración, estas funciones pueden sustituirse o convivir según producto.

### Fórmulas (duración 24h × N desde `fecha_creacion`)

Se usa la **duración** transcurrida (`ahora - fecha_creacion`), comparada con **N × 24 horas** (no son días calendario ni hábiles).

| Etiqueta (UI) | Condición (ticket **abierto**: no `finalizado` ni `cancelado`) |
|---------------|------------------------------------------------------------------|
| **Vencido (proxy)** | Antigüedad **≥ 7 × 24h** (`DiasVencidoProxy = 7`). |
| **Próximo a vencer (proxy)** | Antigüedad **≥ 5 × 24h** y **< 7 × 24h** (`DiasProximoVencerMinimo = 5`). |

Un mismo ticket **no** cuenta a la vez como próximo y vencido: a partir del día 7 entra solo en «vencido (proxy)».

### Evolución futura (estrategia A)

Cuando exista **campo de vencimiento o SLA** en BD, documentar nueva definición aquí y en código; las funciones proxy pueden quedar deprecadas o recalibrarse.

---

## Fase 2.0 — Patrón KPI (fila «lo más importante»)

Definición de **producto + diseño** antes de componentizar en el frontend. Alineado con `internal/domain`: `EsTicketSinAsignar`, `EsTicketProximoVencerProxy`, `EsTicketVencidoProxy`.

### 1. KPIs elegidos (tres)

| # | Métrica | Regla (Fase 0 / dominio) | Etiqueta corta (UI) |
|---|---------|--------------------------|---------------------|
| 1 | Sin asignar | `EsTicketSinAsignar` | **Sin asignar** |
| 2 | Próximo a vencer (proxy) | `EsTicketProximoVencerProxy` | **Próximo a vencer (est.)** |
| 3 | Vencido (proxy) | `EsTicketVencidoProxy` | **Vencidos (est.)** |

El sufijo **(est.)** recuerda que 2 y 3 son **estimaciones por antigüedad**, no SLA contractual (ver Paso A2).

### 2. Severidad si el valor es **> 0**

| KPI | Severidad visual | Nota de producto |
|-----|------------------|------------------|
| Sin asignar | **Ámbar** | Falta responsable en tickets abiertos; priorizar triage. |
| Próximo a vencer (est.) | **Ámbar** | Ventana de alerta (5–7 días desde creación, proxy). |
| Vencidos (est.) | **Rojo** | Mayor severidad en la fila proxy (≥ 7 días desde creación). |

### 3. Regla unificada **0** vs **> 0** (producto + diseño)

| Valor | Tratamiento |
|-------|-------------|
| **0** | **Neutro** — sin acento de alerta (gris / texto estándar; sin ámbar ni rojo en número o contenedor). |
| **> 0** | **Acento según severidad** — ámbar o rojo según la tabla del apartado 2; en implementación UI no basarse **solo** en color (texto auxiliar o icono con significado). |

### 4. Coherencia entre métricas

- Las métricas **2** y **3** son **excluyentes** por ticket (próximo XOR vencido).
- **Sin asignar (1)** es **independiente**: un ticket puede estar sin responsable y además ser «próximo» o «vencido» (est.).

---

## Fase 4 — Bloque «requiere atención» (mensaje de producto)

**Título de la tarjeta (uno solo):** **Requiere atención**  
*(Se descarta «Urgencia» como título principal para no duplicar sensación genérica; el criterio de qué entra en el bloque sigue siendo el mismo.)*

**Criterios** (mismas reglas que Paso A1, A2 y Fase 2.0):

| Prioridad en listas cortas / orden de lectura | Categoría | Regla en dominio |
|-----------------------------------------------|-----------|------------------|
| 1 (máxima) | Vencidos (est.) | `EsTicketVencidoProxy` |
| 2 | Próximo a vencer (est.) | `EsTicketProximoVencerProxy` |
| 3 | Sin asignar | `EsTicketSinAsignar` |

**Notas:**

- Un ticket **vencido (proxy)** tiene prioridad sobre **próximo** y sobre **solo sin asignar** a efectos de ordenar la lista corta (coherente con severidad roja vs ámbar en KPI).
- **Sin asignar** es independiente: puede combinarse con próximo/vencido; al ordenar, la **categoría dominante** del ticket es vencido > próximo > sin asignar (si solo cae en sin asignar, va al final de la prioridad global).
- **Desempate** dentro de la misma categoría (opcional en implementación): más antiguo primero (`fecha_creacion` ascendente).

---

## Fase 4 — Inventario `GET /api/tickets` (query) y decisión MVP

Referencia de código: `handler.ValidarTicketFiltrosQuery`, `repository.TicketRepositoryPg.ListarTodos`, `service.TicketServiceImpl.Listar`.

### Parámetros de query admitidos (todos opcionales)

| Parámetro | Uso en SQL (`ListarTodos`) |
|-----------|----------------------------|
| `estado` | `estado = $n` |
| `tipo_solicitud` | `tipo_solicitud = $n` |
| `departamento_solicitante_id` | `departamento_solicitante_id = $n` |
| `usuario_creador_id` | `usuario_creador_id = $n` |
| `responsable_id` | `responsable_id = $n` (UUID de un usuario; **no** expresa «sin asignar» / `NULL`) |

Los filtros se combinan con **AND**. Orden: `fecha_creacion DESC`.

### Qué **no** se puede filtrar solo con query hoy

| Necesidad | Motivo |
|-----------|--------|
| **Vencido (proxy)** o **próximo a vencer (proxy)** (umbrales 5 / 7 × 24 h desde `fecha_creacion`) | No hay columnas ni parámetros de antigüedad; el cálculo es en dominio (`EsTicketVencidoProxy`, `EsTicketProximoVencerProxy`) o habría que añadir predicados SQL con `NOW()` y duraciones. |
| **Sin asignar** (`responsable_id IS NULL`) | El filtro `responsable_id` solo aplica igualdad a un UUID; no existe param tipo `sin_responsable=true`. |
| **Cola crítica** preordenada | No hay endpoint dedicado; habría que listar y ordenar en servicio o nuevo `GET …/prioritarios`. |

### Alcance por **rol** (importante para enlaces con `?` desde la UI)

- **Administrador:** `Listar` usa `ListarTodos` y **sí aplica** los filtros de query en base de datos.
- **Solicitante:** `ListarPorCreador` — la lista **no** se filtra por query; los parámetros de URL **no** cambian el resultado.
- **Imagen:** `ListarPorDepartamentoImagen` — igual; query **ignorado**.

Por tanto, enlaces del tipo `/tickets?estado=pendiente` solo afinan listado para **admin** hasta que exista una política unificada de filtros por rol.

### Endpoints relacionados ya existentes

- **`GET /api/tickets/resumen`** — conteos (`TicketResumenHome`) sobre el mismo alcance que `Listar` sin filtros; sigue reglas de dominio en servidor (incl. proxies y sin asignar).

### Decisión MVP (aceptada en producto)

- **Home «Lo más importante» y «Requiere atención» (opción A):** números desde resumen + enlaces a **`/tickets`** sin depender de query para proxies o sin asignar.
- **Evolutivo (Fase posterior):** parámetros nuevos (`antiguedad_min` / `sin_responsable`), endpoint de cola prioritaria, o filtrado en cliente tras `GET /api/tickets` según volumen y rol.

### Coherencia por rol (home y listado)

- **`GET /api/tickets/resumen`** y **`GET /api/tickets`** sin filtros usan el mismo **`TicketService.Listar`** → **mismo conjunto de tickets** por usuario (solicitante: creados por él; imagen: cola del departamento Imagen; administrador: todos).
- La UI de home y Mis tickets muestra KPI/resumen/listado solo a roles con acceso de **lectura** al módulo (`usuarioPuedeAccederModuloTickets`: solicitante, administrador, imagen). El alta (`/tickets/nuevo`) sigue **solicitante y administrador** solamente, alineado a `POST /api/tickets`.

### Enlaces en frontend (Mis tickets)

- La app usa **`construirRutaMisTickets`** (`tickets-api.ts`): misma query que `GET /api/tickets` vía **`construirSearchParamsTickets`** y **`TICKET_QUERY_PARAM`** (snake_case en URL).
- Los filtros del formulario del listado se arman con **`construirTicketFiltrosQuery`**; la home puede pasar un **`TicketFiltrosQuery`** cuando exista equivalente (p. ej. `estado`, `responsable_id` con UUID).
- **Vencido / próximo (proxy)** y **sin asignar (NULL):** hoy **`filtrosListado: undefined`** → ruta **`/tickets`** sin query hasta **Fase 5** (filtros por antigüedad / SLA o params nuevos en API).

---

## Próximos pasos (Fase 0)

- B: inventario de API para contar estas métricas → cubierto en **Fase 4 — Inventario GET /api/tickets** arriba.
- C: alcance por rol en dashboard.

## Próximos pasos (Fase 2)

- 2.1–2.4: tipografía, componente `KpiCelda`, colores Tailwind, integración en home con datos mock o reales.
