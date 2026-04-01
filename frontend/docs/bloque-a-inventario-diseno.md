# Bloque A — Inventario de diseño (antes de tokens y primitivos)

**Fecha:** 2026-03-24  
**Alcance:** inventario únicamente; **no** incluye cambios en `tailwind.config`, páginas ni nuevos componentes. Objetivo: fundamentar la **Fase 1 — Tokens y utilidades**.

---

## 1. Configuración actual

### 1.1 `tailwind.config.js`

- `content`: `index.html` + `./src/**/*.{js,ts,jsx,tsx}` — correcto.
- `theme.extend`: **vacío** (`{}`). No hay colores, espaciados ni tipografía semántica propios.
- `plugins`: ninguno.

**Consecuencia:** Todo el diseño depende de la **paleta por defecto** de Tailwind (`gray-*`, `blue-*`, etc.) y de **clases literales** en cada archivo.

### 1.2 `src/styles/index.css`

- Solo las tres capas: `@tailwind base`, `components`, `utilities`.
- **Sin** variables CSS custom, `@layer base` ni resets de proyecto.

---

## 2. Uso de color hoy (patrón dominante)

| Familia | Uso principal en la app |
|--------|-------------------------|
| **gray-*** | Texto (`600`–`900`), bordes (`100`–`300`), fondos (`50`–`100`), estados deshabilitados (`100`). Muy repetido. |
| **blue-*** | Acciones primarias (`600`–`700`), enlaces (`600`–`800`), foco (`ring-blue-500`), hover en filas (`blue-50/60`), badges (`blue-100` / `blue-900`). |
| **red-*** | Alertas error, bordes `red-200`–`300`, fondos `red-50`, texto `red-800`–`900`. |
| **amber-*** | Avisos no bloqueantes (`amber-50`, `amber-200`, `amber-950`). |
| **green-*** | Éxito puntual (`AdminUsuariosPage`, `TicketDetallePage`). |
| **indigo / emerald** | No aparecen en el inventario reciente. |

**Texto:** predominan `text-gray-600` (cuerpo secundario), `text-gray-800` / `text-gray-900` (títulos y énfasis).

---

## 3. Repeticiones problemáticas (para atacar con tokens)

### 3.1 Azules y grises “casi iguales, distintos tokens”

- Enlaces: mezcla de `text-blue-600`, `text-blue-700`, `text-blue-800`, `hover:text-blue-800`, `decoration-blue-400`.
- Texto principal: `gray-800` vs `gray-900` en títulos (`h1` vs `h2`) sin criterio documentado.
- Bordes de superficie: `border-gray-100` (KPI, tablas, gráfico) vs `border-gray-200` (tarjetas) vs `border-gray-300` (inputs).

### 3.2 Patrones de componente duplicados en muchas páginas

- **Botón primario** (`bg-blue-600`, `hover:bg-blue-700`, `rounded-md`, `shadow`, mismo foco): `TicketsPage`, `TicketNuevoPage`, `AdminUsuarioEditarPage`, `TicketDetallePage`, etc. — strings casi idénticos.
- **Botón secundario** (`border-gray-300`, `bg-white`, `shadow-sm`, `hover:bg-gray-50`): mismo patrón repetido.
- **Input / select** (`rounded-lg`, `border-gray-300`, `shadow-sm`, `focus:ring-blue-500/30` o `focus:ring-1`): `TicketsPage`, `LoginPage`, `SelectDepartamento`, `TicketDetallePage` con pequeñas variaciones (`ring-1` vs `ring-2`).
- **Tarjeta blanca** (`rounded-lg border border-gray-200 bg-white p-4 shadow-sm`): `TarjetaSeccionHome`, filtros en tickets, perfil, detalle, etc.
- **Alerta error** (`rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900`): `AppHomePage`, `TicketsPage`, `AlertaErrorUsuariosAdmin`, etc.
- **Alerta ámbar** (`amber-200` / `amber-50` / `amber-950`): varias páginas.

### 3.3 `rounded-*` mezclados

| Valor | Uso típico |
|-------|------------|
| `rounded-md` | Botones, alertas compactas, skeleton, algunos inputs en detalle. |
| `rounded-lg` | Tarjetas de contenido, inputs en formularios largos, tablas envueltas. |
| `rounded-xl` | Contenedor principal del login (caso aislado más “grande”). |
| `rounded-full` | Spinners, pills de tipo de solicitud. |

**Riesgo:** sin regla, un mismo tipo de control (p. ej. input) alterna `md` vs `lg`.

### 3.4 Sombras ad hoc

- `shadow-sm`: header, tarjetas, inputs, botones outline.
- `shadow` (default): botones primarios en varias páginas.
- `shadow-md`: **solo** login (card + botón enviar) — sensación distinta al resto de la app.
- A veces botón primario **sin** `shadow` explícito (`TicketDetallePage` línea ~595).

### 3.5 Foco visible

- Patrón recurrente: `focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2`.
- `LoginPage` usa `focus-visible:outline` en el botón principal — **distinto** del resto.

---

## 4. Archivos que ya centralizan algo (positivo)

| Archivo | Contenido |
|---------|-----------|
| `components/kpi-celda-home-variantes.ts` | Clases de KPI por variante (neutral / atención / crítico). |
| `components/TarjetaSeccionHome.tsx` | `CLASE_TARJETA_SECCION_HOME`, título, cuerpo. |
| `constants/home-skeleton-pulso.ts` | `CLASE_SKELETON_PULSO_HOME`. |
| Varios layouts / páginas | Constantes string para `focoTarjeta`, `enlaceAccesoRapido`, botones en `AdminUsuarioEditarPage`, etc. |

Siguen siendo **cadenas Tailwind largas** duplicadas entre archivos; conviene evolucionar a **tokens + primitivos** sin perder estos puntos de anclaje.

---

## 5. Alcance explícito de esta fase (Bloque A)

| Incluye | No incluye |
|---------|------------|
| Inventario y este documento | Cambiar `tailwind.config` |
| Fundamentos para Fase 1 (tokens + primitivos) | Rediseñar pantallas completas |
| Identificar duplicación y inconsistencias | Nuevos flujos de producto |

---

## 6. Próximo paso sugerido (Bloque B / Fase 1)

1. Nombrar tokens semánticos que mapeen a los grupos de arriba (p. ej. `surface`, `border-subtle`, `text-muted`, `primary`, `danger`).  
2. Extraer **Button**, **TextLink**, **Field** (label + input), **Card**, **Alert**, **Badge** a partir de los patrones más repetidos de la tabla de la §3.2.  
3. Migrar **de a una pantalla** o **de un flujo** (p. ej. solo `AppLayout` + login) para validar tokens antes de un refactor masivo.
