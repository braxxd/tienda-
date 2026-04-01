-- Datos mínimos para probar el stack Docker (solo desarrollo).
-- Login: AUTH_DEV_PLACEHOLDER=true en compose → cualquier contraseña no vacía.
-- Email: admin@local.test

WITH d AS (
  INSERT INTO departamentos (nombre, es_imagen) VALUES ('General', false) RETURNING id
)
INSERT INTO usuarios (nombre, email, departamento_id, rol, activo)
SELECT 'Admin local', 'admin@local.test', id, 'administrador', true FROM d;
