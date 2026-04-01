# Fase 6 — Paso 1: Pregunta de negocio (gráfico opcional)

Este documento fija las decisiones de producto para un único gráfico de series temporales **sin implementación** en este paso. Debe mantenerse alineado con `TicketService.Listar` / `ResumenHome` (`metricas-ticket-fase0.md`, coherencia por rol).

---

## 1. Pregunta concreta y medible (elegida)

**¿Cuántos tickets entraron por día en los últimos 7 días?**

| Criterio | Definición operativa |
|----------|----------------------|
| **“Entraron”** | Alta de ticket: contar por **`fecha_creacion`** (mismo criterio que “ticket existe” en el listado). |
| **Agregación** | Una observación por **día calendario** (bucket diario). |
| **Interpretación** | Mide ritmo de **creación** dentro del conjunto de tickets que el usuario ya puede ver; no implica “trabajo cerrado” ni SLA. |

**Por qué esta pregunta y no “cerrados por día”:** el cierre requiere definir evento temporal único (`fecha_cierre`, cambio a `finalizado`/`cancelado`, o auditoría). Es viable en una fase siguiente si existe columna o regla clara en dominio/BD; para el MVP de serie temporal, **creación por día** es la más barata y coherente con datos ya listos por ticket.

---

## 2. Ventana temporal y unidad

| Parámetro | Decisión |
|-----------|----------|
| **Ventana** | **Últimos 7 días** en sentido **corrido** (rolling): desde el inicio del día `hoy − 6` hasta el fin del día `hoy` (7 buckets diarios inclusivos), salvo que producto prefiera semana ISO (lun–dom); en ese caso documentar zona horaria. |
| **Unidad** | **Día** (un punto por día). |
| **Hora** | **No** en el MVP: solo si más adelante hay volumen y necesidad explícita (p. ej. picos intradía en soporte 24/7). |
| **Zona horaria** | Acordar una sola referencia para armar buckets (p. ej. **UTC** en servidor o zona de la organización) y documentarla en el contrato del endpoint futuro. |

**Series esperada:** hasta **7** puntos; días sin altas → **0** explícito (el gráfico no debe “saltar” días sin etiquetar salvo decisión de producto de rellenar ceros en cliente).

---

## 3. Audiencia y permisos

| Aspecto | Decisión |
|---------|----------|
| **Quién ve el gráfico** | Usuarios con acceso de lectura al módulo de tickets (**mismo criterio que la home “Lo más importante”**): rol **solicitante**, **imagen** (cola departamento Imagen) y **administrador**, según `usuarioPuedeAccederModuloTickets` en frontend y el mismo alcance que `GET /api/tickets` / `GET /api/tickets/resumen` en backend. |
| **Alcance de los datos** | **Mismo conjunto de tickets** que `Listar(ctx, usuarioID, nil)` **sin filtros de query**: solicitante → creados por él; imagen → cola del departamento Imagen; administrador → todos los tickets (equivalente a listado global sin filtros). |
| **Coherencia** | La suma de “entradas” en la ventana **no tiene por qué** coincidir con el KPI “Abiertos” del resumen (instantáneo distinto + ventana de 7 días); sí debe ser **inteligible** que el gráfico cuenta **altas diarias** sobre “mis tickets visibles”. |
| **Por departamento** | **No** como vista separada en el Paso 1: el solicitante ya está acotado por su ámbito; el admin ve todo. Un filtro “por departamento” sería evolutivo y solo tendría sentido con filtros reales en `ListarTodos` ya alineados en UI. |

---

## 4. Criterios de salida del Paso 1

- [x] Pregunta de negocio única y medible redactada.  
- [x] Ventana (7 días), unidad (día) y política de zona horaria **a acordar** antes del contrato API.  
- [x] Audiencia y alcance **alineados** a listado/resumen actual por rol.  

**Siguiente paso:** [fase6-graficos-paso2-contrato-datos.md](./fase6-graficos-paso2-contrato-datos.md) — contrato HTTP, límites y estrategia de agregación / BD.
