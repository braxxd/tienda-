# Bloque D — Reglas de uso y migración gradual

**Alcance:** convención de equipo y guía de cuándo usar tokens y primitivos (`src/components/ui/`). Complementa [Bloque A](bloque-a-inventario-diseno.md) (inventario) y [Bloque B](bloque-b-tokens.md) (tokens técnicos).

---

## 1. Token → uso (referencia única)

Los valores viven en `src/styles/index.css` y `tailwind.config.js`. Esta tabla resume **intención de uso**; el detalle de clases (`ring`, opacidad) está en Bloque B.

| Token / clase Tailwind | Cuándo usarlo |
|------------------------|----------------|
| `primary`, `primary-hover`, `primary-foreground` | Acción principal única en el bloque (CTA, enviar formulario, confirmar paso crítico). |
| `primary-soft`, `primary-soft-fg` | Etiquetas informativas que refuerzan marca (badges, chips), no botones. |
| `surface` | Fondo de tarjeta, panel o bloque sobre fondo de página. |
| `surface-muted` | Listas, zebra suave, hover de fila, fondo de layout. |
| `surface-inverse` | Piezas sobre fondo oscuro (poco uso hoy; reservado). |
| `border`, `border-strong`, `border-subtle` | Inputs, divisores, contornos de card; `strong` para énfasis o foco secundario. |
| `foreground`, `secondary`, `muted`, `subtle` | Título → cuerpo → ayuda → placeholder; no saltar niveles sin motivo. |
| `danger` (+ `danger-bg` / `border` / `text`) | Errores de validación, alertas destructivas, texto de riesgo. |
| `warning-*` | Avisos que requieren lectura pero no bloquean del todo. |
| `success-*` | Confirmaciones, estados OK, mensajes positivos. |
| `ring-ring-focus` | Foco visible (ya aplicado en primitivos; no inventar otro anillo en la misma pantalla). |
| `text-page-title`, `text-section-title`, `text-body`, `text-caption` | Jerarquía tipográfica de página → sección → cuerpo → leyenda. |
| `rounded-card`, `rounded-control` | Contenedor grande vs control interactivo (botón, input, badge). |
| `shadow-card`, `shadow-elevated` | Tarjeta estándar vs bloque destacado (p. ej. login). |
| `p-section`, `gap-section`, `section-lg`, `compact` | Ritmo vertical entre secciones vs huecos compactos en formularios densos. |

**Regla:** si un color no encaja en la tabla, preferir ampliar el token en Bloque B antes de añadir un `gray-700` suelto en un archivo nuevo.

---

## 1.b Cáscara — ancho único cabecera / main

El ancho máximo del contenido bajo `AppLayout` está en **`src/layouts/app-layout-constantes.ts`**: `MAX_ANCHO_CONTENIDO_APP` (`max-w-6xl`) y `ANCHO_CONTENIDO_APP` (envoltura completa). La **cabecera** y el **contenedor del `Outlet`** comparten esa constante. Las páginas **no** deben repetir el envoltorio; sí pueden usar **`max-w-*` menores** dentro (formularios, grillas).

---

## 1.c Cáscara — capas de fondo y separación cabecera / contenido

| Capa | Fondo / borde | Notas |
|------|----------------|--------|
| Shell (página) | `bg-surface-muted` | Raíz del layout en `/app`. |
| Cabecera | `bg-surface`, `border-b border-border`, `shadow-sm` | Sombra solo aquí para jerarquía; `z-10` si hace falta superposición. |
| Aside | `bg-surface`, borde inferior (móvil) o derecho (escritorio) | Sin sombra. |
| `main` | `bg-surface-muted`, scroll vertical | Alineado al shell. |
| Interior del `main` | `py-6 md:py-section` | Más aire en escritorio (`section` = 32px). |

---

## 1.d Cáscara — navegación responsive

| Decisión | Detalle |
|----------|---------|
| **Breakpoint** | Tailwind **`md`** (768px): por debajo, menú en **panel colapsable**; desde `md`, **aside** fijo (`md:w-56`). |
| **Móvil** | Botón **“Menú de navegación”** / **“Cerrar menú”** (`Button` ghost), `aria-expanded`, `aria-controls` al panel, cierre con **Escape** y al **cambiar de ruta**. |
| **Lista de ítems** | Una sola fuente: `ListaNavApp` (`lista-nav-app.tsx`), reutilizada en el panel y en el aside (sin duplicar enlaces a mano). |
| **Scroll horizontal** | **No** se usa en la versión actual; si se reintrodujera, habría que revisar `scroll-padding`, foco y `whitespace-nowrap` solo donde aplique. |

---

## 2. Primitivos: cuándo usar cada variante

### 2.1 `Button` (`@/components/ui`)

| Variante | Uso |
|----------|-----|
| **primary** | Una acción principal por vista o por diálogo (enviar, guardar, “Entrar”, confirmar). |
| **secondary** | Acción alternativa no destructiva (Cancelar que cierra, “Volver” en flujo, segundo CTA de igual peso visual que no debe ganar al primario en la misma fila). |
| **ghost** | Acciones repetidas en toolbar, iconos con texto, “Más opciones”, filtros; menor peso que secondary. |
| **danger** | Eliminar definitivamente, revocar, acciones irreversibles; solo si el copy lo justifica. |

**Tamaños:** `sm` en tablas densas o barras; `md` por defecto en formularios y modales.

**No usar `Button`** para navegar a otra ruta: usar `TextLink` o `Link`/`NavLink` según el patrón de navegación.

### 2.2 `TextLink` y enlaces

| Variante | Uso |
|----------|-----|
| **default** | Enlace que debe leerse como acción o salto importante (ir a detalle, “¿Olvidaste…?” si es CTA). |
| **muted** | Enlaces secundarios en párrafos, pies de tarjeta, “Ver todos” sin competir con el título. |

**Interno (SPA):** `TextLink` (`react-router` `Link`). **Externo:** `<a href="…" className={textLinkClassName('default' \| 'muted')} rel="noopener noreferrer" target="_blank">` cuando corresponda.

### 2.3 Otros primitivos (recordatorio breve)

| Componente | Uso |
|------------|-----|
| `Field` | Formularios con etiqueta + error; mantiene `id` / `htmlFor` / `aria-describedby`. |
| `Input` / `Label` | Campos sueltos o composición manual. |
| `Card` + `CardHeader` / `CardBody` | Agrupar contenido con borde y sombra alineados a tokens. |
| `Badge` | Estado de ticket, rol, etiqueta corta; variantes suaves; **no** sustituye un botón. |

---

## 3. Regla de equipo (archivos nuevos vs viejos)

| Situación | Qué hacer |
|-----------|-----------|
| **Archivo nuevo** (página, componente, hook con UI) | Usar **tokens** semánticos y **primitivos** de `@/components/ui` salvo excepción justificada (p. ej. gráfico SVG con colores de datos). |
| **Archivo existente** | **No** refactorizar masivamente “por estilo”. Migrar **solo** cuando se toque esa pantalla o componente por feature o bug (diff acotado). |
| **PRs** | Evitar **megadiffs** solo de estilo. Si hace falta un barrido grande, acordarlo en tarea aparte y por carpetas. |

---

## 4. Migración gradual: orden sugerido (piloto)

Antes de abarcar toda la app, conviene repetir los mismos patrones en:

1. **Cabecera / layout** (`AppLayout`, navegación principal): unifica superficies, enlaces y botón de sesión.
2. **Login** (y flujos de auth similares): `Field`, `Input`, `Button`, mensajes `danger` / tokens de error.
3. **Formularios** (alta/edición de ticket, perfil, admin): mismos primitivos y `Card` donde aplique.

El resto de páginas se va alineando cuando entren en mantenimiento.

---

## 5. Build y cambios de diseño

Tras cambiar `tailwind.config.js` o `index.css`: `npm run build` en `frontend/`.

---

## 6. Referencias en el repo

| Recurso | Ruta |
|---------|------|
| Tokens CSS | `src/styles/index.css` |
| Extend Tailwind | `tailwind.config.js` |
| Ancho layout `/app` | `src/layouts/app-layout-constantes.ts` |
| Lista nav app (drawer + aside) | `src/layouts/lista-nav-app.tsx` |
| Primitivos | `src/components/ui/` |
| Barrel | `src/components/ui/index.ts` |
