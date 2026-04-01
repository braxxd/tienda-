# Fase 6 — Paso 3: Diseño UI/UX (gráfico opcional en home)

Especificación de interfaz **sin implementación obligatoria** en este paso. Se apoya en [Paso 1](./fase6-graficos-paso1-pregunta-negocio.md) (pregunta de negocio, ventana de 7 días) y [Paso 2](./fase6-graficos-paso2-contrato-datos.md) (contrato `GET …/metricas/altas-por-día`).

---

## 1. Ubicación en la página (orden y jerarquía)

### 1.1 Orden vertical (arriba → abajo)

El bloque del gráfico debe ir **al final** del contenido principal de la home, **después** de todo lo ya definido:

1. Cabecera «Inicio»  
2. **Lo más importante** (KPI + puente «¿Qué podés hacer?»)  
3. **Requiere atención**  
4. **Accesos y resumen rápido** (grid Accesos rápidos | Tus solicitudes)  
5. **← Nuevo:** sección «Tendencia» / «Altas por día» (nombre final a fijar en copy)

En `AppHomePage.tsx`, el nuevo `<section>` debe ser **último hijo** del contenedor con `space-y-8` (o equivalente), **no** insertarse entre KPI y el puente ni entre el puente y «Requiere atención».

### 1.2 Jerarquía visual

| Objetivo | Cómo |
|----------|------|
| No competir con «Lo más importante» | Título de sección en **menor énfasis** que «Lo más importante» (p. ej. `text-base font-semibold` como las demás subsecciones, no `text-xl`). |
| Un solo bloque contenido | Misma familia que `TarjetaSeccionHome`: borde, fondo blanco, padding coherente con el resto de la home. |
| Ancho | `w-full min-w-0` dentro del `main` ya acotado por `AppLayout` (`max-w-6xl`); **sin** segunda fila de KPI ni altura que iguale la cuadrícula de cuatro celdas. |

---

## 2. Tipo de gráfico y copy

| Decisión | Recomendación MVP |
|----------|-------------------|
| **Forma** | **Barras** verticales por día (eje X = día, eje Y = cantidad). Las fechas son categorías discretas; las barras comunican mejor el conteo por bucket que una línea continua. **Línea** aceptable si producto prefiere énfasis en tendencia; no combinar ambos. |
| **Título (h2)** | Ej.: «Tickets nuevos por día» o «Altas de tickets por día». |
| **Subtítulo / leyenda breve** | Una línea bajo el título: *«Cantidad de tickets creados por día en los últimos 7 días, según lo que podés ver en Mis tickets (misma regla que el listado).»* Ajustar longitud; debe aclarar **qué** se cuenta y **alcance** sin duplicar el párrafo entero de KPI. |

---

## 3. Cuándo mostrar el gráfico vs. mensaje en texto

Objetivo: **no mostrar un gráfico vacío o plano que confunda** (ej. ejes sin barras visibles, o todas en cero sin contexto).

| Situación | UI |
|-----------|-----|
| **Carga** | Skeleton acotado al alto del gráfico **o** texto «Cargando…» dentro de la tarjeta; coherente con pulsos ya usados en home (`home-skeleton-pulso`). |
| **Error de API** | `role="alert"`, mensaje breve + opción «Reintentar» si aplica; **sin** canvas/SVG de gráfico. |
| **Serie recibida con al menos un día con `cantidad > 0`** | Mostrar **gráfico** + leyenda + **representación accesible** (§4). |
| **Serie recibida con todos los días en `cantidad === 0`** | **No** mostrar gráfico; mensaje en texto plano, p. ej.: *«No hubo tickets nuevos en este periodo.»* (copy final de producto). |
| **Sin puntos en `serie` (array vacío) o respuesta inválida** | Tratar como «sin datos suficientes»: texto *«No hay datos suficientes para mostrar la tendencia.»* y sin gráfico. |

**Nota:** el backend puede devolver 7 filas con ceros (Paso 2); la UI decide mostrar gráfico solo si hay **al menos un valor > 0**, salvo que producto prefiera siempre mostrar barras en cero (documentar si se cambia).

---

## 4. Accesibilidad

### 4.1 Más allá del color

- No usar solo color para transmitir magnitud: las **barras** ya llevan **altura** (perceptible); añadir **etiquetas numéricas** encima de cada barra o al hacer foco/hover si el diseño lo permite.  
- Contraste de texto/etiquetas: alineado a WCAG respecto a fondo de la tarjeta y de las barras.  
- Si se usa color distinto por barra, mantener **forma/tamaño** como canal principal.

### 4.2 Lectores de pantalla y datos equivalentes

| Técnica | Uso |
|---------|-----|
| **Región semántica** | `<section>` con `aria-labelledby` apuntando al `h2` del bloque. |
| **Gráfico como imagen decorativa o resumen** | Si el SVG/canvas no es navegable: `aria-hidden="true"` en el contenedor del dibujo y **tabla o lista** con los mismos datos visible para SR. |
| **Tabla resumida** | `<table>` con `<caption>` describiendo la métrica; columnas `Fecha` / `Cantidad`. Puede ir **solo para SR** con clase tipo `sr-only` **o** visible como «Datos (tabla)» bajo el gráfico para todos (mejor para exportación mental y verificación). |
| **Texto alternativo** | Si se modela como imagen: `aria-label` en el contenedor con resumen, p. ej. *«Gráfico de barras: tickets nuevos por día del … al …; valores: …»* solo si no hay tabla duplicada (evitar redundancia). |

### 4.3 Exportación (opcional en MVP)

- Enlace o botón «Copiar datos» / «Descargar CSV» con las mismas filas que la tabla: **opcional**; si no hay en MVP, la **tabla HTML** ya permite copiar desde el navegador.

---

## 5. Checklist de salida del Paso 3

- [x] Ubicación: **debajo** de KPI → puente → Requiere atención → accesos.  
- [x] **Un** gráfico (barras recomendadas), título + leyenda breve.  
- [x] Reglas de visualización: gráfico solo con **datos significativos**; mensajes claros sin gráfico vacío.  
- [x] Accesibilidad: contraste, datos no solo por color, tabla/listado equivalente para SR.  

**Siguientes pasos:** implementación backend (Paso 2), componente de gráfico + fetch en frontend, pruebas e2e/visual y revisión de copy en español.
