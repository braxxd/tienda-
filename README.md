# Sistema de Tickets - Departamento Imagen

Aplicación web para gestionar solicitudes al Departamento de Sistemas de Imagen (backend en Go, frontend en React).

## Estructura del proyecto

```
isstemas de ticket/
├── levantamiento_sistema_tickets.md   # Requerimientos funcionales
├── README.md
│
├── backend/                 # API en Go
│   ├── cmd/
│   │   └── api/
│   │       └── main.go      # Entrada de la aplicación
│   ├── internal/            # Código privado de la aplicación
│   │   ├── config/          # Configuración (env, BD)
│   │   ├── domain/          # Entidades y reglas de negocio
│   │   ├── handler/         # Controladores HTTP
│   │   ├── middleware/      # Middlewares (auth, logging, etc.)
│   │   ├── repository/      # Acceso a datos (persistencia)
│   │   └── service/         # Lógica de negocio
│   ├── pkg/                 # Código reutilizable (si aplica)
│   ├── migrations/          # Migraciones de base de datos
│   ├── configs/             # Archivos de configuración
│   └── go.mod
│
└── frontend/                # SPA en React + TypeScript + Tailwind
    ├── public/
    ├── src/
    │   ├── components/      # Componentes reutilizables
    │   ├── pages/           # Páginas/vistas
    │   ├── hooks/           # Hooks personalizados
    │   ├── services/        # Llamadas a la API
    │   ├── types/           # Tipos e interfaces TypeScript
    │   ├── utils/           # Utilidades
    │   ├── assets/          # Imágenes, fuentes, etc.
    │   ├── styles/          # Estilos globales (Tailwind)
    │   ├── App.tsx
    │   └── main.tsx
    ├── index.html
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.js
    └── tsconfig.json
```

## Uso de cada carpeta

### Backend (Go)

| Carpeta | Uso |
|--------|-----|
| `cmd/api` | Punto de entrada; inicializa servidor y dependencias. |
| `internal/config` | Carga de variables de entorno y configuración. |
| `internal/domain` | Modelos (Usuario, Ticket, Mensaje, etc.) y enums. |
| `internal/handler` | Handlers HTTP por recurso (tickets, usuarios, auth). |
| `internal/middleware` | Autenticación, CORS, logging, recuperación de panics. |
| `internal/repository` | Implementación de persistencia (BD). |
| `internal/service` | Casos de uso: crear ticket, asignar, responder, finalizar. |
| `migrations` | Scripts SQL o herramientas de migración. |

### Frontend (React)

| Carpeta | Uso |
|--------|-----|
| `src/components` | Botones, formularios, listas, layout, etc. |
| `src/pages` | Vistas por ruta (lista de tickets, detalle, login, admin). |
| `src/hooks` | Hooks para datos (useTickets, useAuth) y UI. |
| `src/services` | Cliente HTTP y funciones que llaman al backend. |
| `src/types` | Interfaces de Ticket, Usuario, Respuesta API. |
| `src/utils` | Helpers (formato de fecha, validaciones). |

## Documentación de la API (backend)

- **[backend/docs/api.md](backend/docs/api.md)** — Rutas, autenticación y reglas de respuesta.
- **Auditoría (solo admin):** `GET /api/auditoria` — log paginado con filtros y totales; ver sección *Auditoría* en [api.md](backend/docs/api.md#auditoría).
- **Tickets cerrados:** `POST /api/tickets/{id}/mensajes` y `POST` de adjuntos (al ticket o a un mensaje) devuelven **400** si el ticket está en estado `finalizado` o `cancelado`, con mensaje claro en JSON (`error` + `codigo`).

## Cómo ejecutar

### Backend

```bash
cd backend
go run ./cmd/api
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

El frontend en desarrollo hace proxy de `/api` al backend (puerto 8080 en `vite.config.ts`). Ajusta el puerto del backend en `vite.config.ts` si es necesario.
