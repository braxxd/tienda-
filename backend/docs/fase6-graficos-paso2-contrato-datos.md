# Fase 6 — Paso 2: Contrato de datos (API o agregación)

Documento de diseño (sin implementación obligatoria en este paso). Se apoya en [fase6-graficos-paso1-pregunta-negocio.md](./fase6-graficos-paso1-pregunta-negocio.md) (pregunta, ventana de 7 días, alcance por rol).

---

## 1. ¿Nuevo endpoint?

**Sí.** Hace falta un recurso dedicado que devuelva **solo la serie agregada**, no el listado completo de tickets.

| Criterio | Motivo |
|----------|--------|
| **No reutilizar `GET /api/tickets`** | Devolvería N filas completas; el cliente no debe agrupar por día ni descargar historia solo para un gráfico. |
| **No reutilizar solo `GET /api/tickets/resumen`** | Es un snapshot de conteos actuales (KPI), no una serie temporal. |
| **Nuevo contrato acotado** | Una respuesta pequeña y estable facilita cache, tests y evolución (otras métricas después). |

**Ruta propuesta (convención alineada al dominio actual):**

```http
GET /api/tickets/metricas/altas-por-dia
```

- Prefijo `/api/tickets` mantiene coherencia con el recurso **tickets** y el mismo middleware de autenticación que el resto del API.
- Alternativa aceptable: `GET /api/metricas/tickets/altas-por-dia` si se prefiere agrupar todos los reportes bajo `/api/metricas/` (implica decisión de enrutado única).

---

## 2. Contrato HTTP (propuesta)

### 2.1 Query string

| Parámetro | Obligatorio | Descripción |
|-----------|-------------|-------------|
| `desde` | Recomendado | Fecha inicio del rango inclusive, **ISO 8601 fecha** (`YYYY-MM-DD`) en la **zona de corte acordada** (ver §4). |
| `hasta` | Recomendado | Fecha fin del rango **inclusive** (`YYYY-MM-DD`). |
| `granularidad` | Opcional | Valor fijo para el MVP: `dia` (por defecto). Reservado para futuro (`semana`, `mes`); si no se soporta → **400**. |

**MVP acotado al Paso 1:** si se omite `desde`/`hasta`, el servidor puede aplicar **últimos 7 días corridos** (comportamiento por defecto documentado) para simplificar el cliente.

### 2.2 Cuerpo JSON de respuesta (200)

Forma mínima:

```json
{
  "serie": [
    { "fecha": "2025-03-18", "cantidad": 4 },
    { "fecha": "2025-03-19", "cantidad": 0 }
  ],
  "meta": {
    "zonaHoraria": "UTC",
    "granularidad": "dia",
    "desde": "2025-03-18",
    "hasta": "2025-03-24"
  }
}
```

| Campo | Regla |
|-------|--------|
| `serie` | Array ordenado por `fecha` ascendente. Cada día del rango solicitado **debe** aparecer; días sin altas → `cantidad: 0` (evita huecos en el gráfico; coherente con Paso 1). |
| `meta.zonaHoraria` | Declara cómo se armaron los buckets (p. ej. `UTC` o `America/Argentina/Buenos_Aires`). |
| `meta.granularidad` | Eco del valor aplicado. |

Nombre alternativo del arreglo: `series` en plural — elegir uno y mantenerlo en OpenAPI/handlers.

### 2.3 Códigos HTTP

| Código | Cuándo |
|--------|--------|
| **200** | Serie calculada (puede ser todo ceros). |
| **400** | Rango inválido (`desde` > `hasta`), ventana mayor al máximo permitido, `granularidad` no soportada, fechas mal formateadas. |
| **401** | Sin token o token inválido (misma pila que el resto de `/api`). |
| **403** | Usuario sin permiso para el módulo de tickets (misma política que listado/resumen; p. ej. rol no autorizado). |
| **500** | Error interno. |

**Comportamiento “sin datos”:** **200** con `serie` de longitud acorde al rango (p. ej. 7 entradas con `cantidad: 0`). No usar 404 por “no hay tickets en el periodo”.

---

## 3. Carga en BD y estrategias de agregación

### 3.1 Qué evitar

- **`COUNT(*)` ad hoc sobre toda la tabla `tickets` sin predicado temporal** ni índice acorde.
- **Reutilizar `Listar` en memoria** y agrupar en Go: carga O(N) en tickets visibles; inaceptable para volúmenes medianos.

### 3.2 Estrategia recomendada por fase

| Fase | Enfoque | Cuándo |
|------|---------|--------|
| **MVP (ventana corta, p. ej. ≤ 31 días)** | **Consulta agregada en SQL** con predicado `fecha_creacion >= $inicio AND fecha_creacion < $fin_exclusive` (o equivalente inclusivo según convención), `GROUP BY` bucket diario (`date_trunc('day', fecha_creacion)` en la zona elegida), y **misma semántica de filtro por rol** que `Listar` (subconsultas o reutilización de predicates del repositorio). La tabla `tickets` ya tiene índice `idx_tickets_fecha_creacion` — el plan debe acotar por rango temporal antes de agrupar. | Tráfico moderado, ventana acotada por API (§4). |
| **Escala / muchas lecturas** | **Cache con TTL** (p. ej. 5–15 min) clave = `(usuario_id, desde, hasta, granularidad)` o hash del conjunto visible. | Reduce presión repetida en home. |
| **Muy alto volumen o informes largos** | **Tabla de agregados diarios** (`ticket_altas_por_dia` por dimensión necesaria) rellenada por **job batch** (cron) o **triggers** (más complejo de mantener), o **vista materializada** refrescada periódicamente. | Cuando el costo del GROUP BY en ventana aun acotada deje de ser aceptable. |

**Nota por rol:** para **solicitante** e **imagen** el conjunto base es mucho menor que “todos los tickets”; la consulta agregada debe filtrar **antes** de agrupar (mismo criterio que `ListarPorCreador` / `ListarPorDepartamentoImagen` / `ListarTodos`).

### 3.3 Documentación interna

- Registrar en el servicio si la implementación usa **solo SQL**, **cache**, o **tabla materializada**, para no duplicar lógica de alcance por rol.

---

## 4. Límites operativos

| Límite | Valor sugerido | Respuesta si se excede |
|--------|----------------|-------------------------|
| **Rango máximo** (`hasta` − `desde`) | **31 días** en el MVP (o **90** si producto quiere un solo endpoint para informes); documentar el valor fijado. | **400** con mensaje claro (`error` + `codigo`). |
| **Granularidad** | Solo `dia` en el MVP. | **400** si se pide otra. |
| **Rate limit** | Opcional a nivel de API gateway o middleware (p. ej. por IP/usuario). Si no existe infraestructura, al menos **documentar** “misma política que `GET /api/tickets/resumen`” o línea base futura. | **429** si se implementa más adelante. |

---

## 5. Checklist de salida del Paso 2

- [x] Decisión: **nuevo endpoint** bajo el espacio de nombres de tickets (ruta concreta a fijar en implementación).
- [x] **Contrato** de query + JSON de respuesta + códigos HTTP.
- [x] **Estrategia de BD**: SQL agregado acotado para MVP; evolución cache / tabla agregada / MV documentada.
- [x] **Límites** de rango y comportamiento sin datos (200 + ceros).
- [x] **403** alineado a permisos del módulo tickets.

**Siguiente paso:** [fase6-graficos-paso3-diseno-ui-ux.md](./fase6-graficos-paso3-diseno-ui-ux.md) — ubicación en home, tipo de gráfico, reglas de visibilidad y accesibilidad.

**Implementación:** servicio + repositorio + handler + tests (backend) y componente + fetch (frontend) cuando corresponda.
