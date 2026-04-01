# Bloque B — Tokens (Tailwind + CSS variables)

**Mecanismo:** **Opción B** — variables en `:root` (`src/styles/index.css`) + `theme.extend` en `tailwind.config.js` que referencian `rgb(var(--…) / <alpha-value>)` para compatibilidad con opacidad de Tailwind.

Los componentes existentes **siguen** usando clases `gray-*`, `blue-*`, etc.; la migración a `bg-surface`, `text-foreground-muted`, etc. será gradual (primitivos Fase 1).

---

## Colores semánticos

| Token Tailwind | Uso orientativo |
|----------------|-----------------|
| `bg-primary` / `text-primary` | Acción principal, relleno botón primario |
| `bg-primary-hover` | Hover (o usar clase `hover:bg-primary-hover`) |
| `text-primary-foreground` | Texto sobre botón primario |
| `bg-primary-soft` / `text-primary-soft-fg` | Badges / chips azules suaves |
| `bg-surface` | Fondo blanco de tarjeta |
| `bg-surface-muted` | Fondo gris muy claro (listas, layout) |
| `border-border` / `border-border-strong` / `border-border-subtle` | Bordes de inputs, tarjetas, divisores |
| `text-foreground` / `secondary` / `muted` / `subtle` | Jerarquía de texto |
| `bg-danger-bg` + `border-danger-border` + `text-danger-text` | Alertas error |
| `bg-warning-*` | Avisos ámbar |
| `bg-success-*` | Avisos verde |
| `text-danger` | Icono o acento rojo intenso |
| `ring-ring-focus` | Anillo de foco (con `ring-2 ring-ring-focus`) |

Ajustar solo los valores RGB en `index.css` para un tema distinto sin tocar componentes migrados.

---

## Espaciado

- Escala base: sigue siendo la de Tailwind (múltiplos de **4px** / `0.25rem`).
- Claves extra:
  - `p-section` / `m-section` / `gap-section` → **32px**
  - `section-lg` → **40px**
  - `compact` → **12px**

---

## Tipografía (`fontSize` extendido)

| Clase | Rol |
|-------|-----|
| `text-page-title` | Título de página |
| `text-section-title` | Título de sección / card |
| `text-body` | Cuerpo estándar |
| `text-caption` | Ayudas, pies de tabla |

El peso (`font-semibold`, etc.) se sigue aplicando con utilidades aparte.

---

## Radios y sombras

| Clase | Uso |
|-------|-----|
| `rounded-card` | Tarjetas, contenedores grandes (`0.5rem`, ≈ `rounded-lg`) |
| `rounded-control` | Botones, inputs, alertas compactas (`0.375rem`, ≈ `rounded-md`) |
| `shadow-card` | Sombra suave en tarjetas |
| `shadow-elevated` | Bloques con más elevación (p. ej. login) |

---

## Build

Tras cambiar `tailwind.config.js` o `index.css`: `npm run build`.

---

## Reglas de uso y migración

Tabla resumida **token → uso**, variantes de **Button** / **TextLink** y política archivos nuevos vs viejos: [Bloque D — Reglas de uso y migración gradual](bloque-d-reglas-uso-migracion.md).
