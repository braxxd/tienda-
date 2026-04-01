-- Sistema de Tickets - Departamento Imagen
-- Esquema inicial PostgreSQL (NO EJECUTAR hasta revisar).
-- Revisar: backend/docs/diseno-bd.md

-- Extension para UUIDs
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enums
CREATE TYPE rol_usuario AS ENUM (
  'administrador',
  'solicitante',
  'imagen'
);

CREATE TYPE estado_ticket AS ENUM (
  'pendiente',
  'en_proceso',
  'finalizado',
  'cancelado'
);

CREATE TYPE tipo_solicitud AS ENUM (
  'verificacion_estudio',
  'validacion_reporte',
  'anulacion_factura',
  'validacion_seguro',
  'correccion_administrativa',
  'otro'
);

CREATE TYPE tipo_notificacion AS ENUM (
  'asignado',
  'nueva_respuesta',
  'finalizado',
  'cancelado'
);

-- Tabla: departamentos
CREATE TABLE departamentos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre VARCHAR(100) NOT NULL,
  es_imagen BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabla: usuarios
CREATE TABLE usuarios (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre VARCHAR(200) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  departamento_id UUID NOT NULL REFERENCES departamentos(id),
  rol rol_usuario NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabla: tokens_refresh (persistencia de refresh tokens para renovar JWT)
CREATE TABLE tokens_refresh (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) NOT NULL,
  expira_en TIMESTAMPTZ NOT NULL,
  revocado BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabla: tickets
CREATE TABLE tickets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tipo_solicitud tipo_solicitud NOT NULL,
  descripcion TEXT NOT NULL,
  usuario_creador_id UUID NOT NULL REFERENCES usuarios(id),
  departamento_solicitante_id UUID NOT NULL REFERENCES departamentos(id),
  responsable_id UUID REFERENCES usuarios(id),
  estado estado_ticket NOT NULL DEFAULT 'pendiente',
  fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fecha_cierre TIMESTAMPTZ,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabla: mensajes (conversación tipo chat por ticket)
CREATE TABLE mensajes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  usuario_id UUID NOT NULL REFERENCES usuarios(id),
  contenido TEXT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabla: adjuntos
CREATE TABLE adjuntos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  mensaje_id UUID REFERENCES mensajes(id) ON DELETE CASCADE,
  nombre_archivo VARCHAR(255) NOT NULL,
  ruta_almacenamiento VARCHAR(500) NOT NULL,
  tipo_mime VARCHAR(100) NOT NULL,
  tamano_bytes BIGINT NOT NULL,
  subido_por_id UUID NOT NULL REFERENCES usuarios(id),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabla: notificaciones (internas, in-app)
CREATE TABLE notificaciones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  tipo tipo_notificacion NOT NULL,
  leida BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabla: historial de cambios de estado del ticket
CREATE TABLE historial_estados (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  estado_anterior estado_ticket,
  estado_nuevo estado_ticket NOT NULL,
  usuario_id UUID NOT NULL REFERENCES usuarios(id),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabla: historial de reasignaciones de responsable
CREATE TABLE historial_reasignaciones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  responsable_anterior_id UUID REFERENCES usuarios(id),
  responsable_nuevo_id UUID NOT NULL REFERENCES usuarios(id),
  usuario_reasigno_id UUID NOT NULL REFERENCES usuarios(id),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabla: auditoria (registro genérico de quién hizo qué y cuándo)
CREATE TABLE auditoria (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  usuario_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  tipo_accion VARCHAR(80) NOT NULL,
  entidad VARCHAR(50),
  entidad_id UUID,
  detalles JSONB,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices para consultas frecuentes
CREATE INDEX idx_tickets_usuario_creador ON tickets(usuario_creador_id);
CREATE INDEX idx_tickets_responsable ON tickets(responsable_id);
CREATE INDEX idx_tickets_estado ON tickets(estado);
CREATE INDEX idx_tickets_departamento_solicitante ON tickets(departamento_solicitante_id);
CREATE INDEX idx_tickets_fecha_creacion ON tickets(fecha_creacion);

CREATE INDEX idx_mensajes_ticket ON mensajes(ticket_id);

CREATE INDEX idx_adjuntos_ticket ON adjuntos(ticket_id);

CREATE INDEX idx_notificaciones_usuario ON notificaciones(usuario_id);
CREATE INDEX idx_notificaciones_leida ON notificaciones(usuario_id, leida);

CREATE INDEX idx_historial_estados_ticket ON historial_estados(ticket_id);
CREATE INDEX idx_historial_reasignaciones_ticket ON historial_reasignaciones(ticket_id);

CREATE UNIQUE INDEX idx_tokens_refresh_token_hash ON tokens_refresh(token_hash);
CREATE INDEX idx_tokens_refresh_usuario ON tokens_refresh(usuario_id);
CREATE INDEX idx_tokens_refresh_expira ON tokens_refresh(expira_en);

CREATE INDEX idx_auditoria_usuario ON auditoria(usuario_id);
CREATE INDEX idx_auditoria_creado_en ON auditoria(creado_en);
CREATE INDEX idx_auditoria_tipo_accion ON auditoria(tipo_accion);
CREATE INDEX idx_auditoria_entidad ON auditoria(entidad, entidad_id);
