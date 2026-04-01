-- Fase 14: autenticación local con bcrypt.
-- password_hash: string bcrypt estándar ($2a$/ $2b$/ etc.); nunca contraseña en claro.
--
-- Política para filas existentes y nuevas con NULL:
--   NULL = sin contraseña local configurada → el login con contraseña debe rechazarse hasta que
--   un administrador asigne un hash (p. ej. vía API de usuario en una fase posterior).
-- No se incluye contraseña temporal automática; si se desea, ejecutar un script one-off aparte.

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255) NULL;

COMMENT ON COLUMN usuarios.password_hash IS 'Hash bcrypt de la contraseña; NULL si aún no hay contraseña local. No exponer por API.';
