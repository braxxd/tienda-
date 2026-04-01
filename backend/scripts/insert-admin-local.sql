-- Departamento por defecto si la tabla está vacía
INSERT INTO departamentos (nombre, es_imagen)
SELECT 'General', false
WHERE NOT EXISTS (SELECT 1 FROM departamentos LIMIT 1);

INSERT INTO usuarios (nombre, email, departamento_id, rol, activo, password_hash)
SELECT
  'Administrador local',
  'brauliobinet28@gmail.com',
  d.id,
  'administrador'::rol_usuario,
  true,
  '$2a$10$zZP.zzxuqhuVDI4xryFvCurm7qOqA9dVQlMg1MBBDewWrrgfXgnC6'
FROM departamentos d
ORDER BY d.nombre
LIMIT 1
ON CONFLICT (email) DO UPDATE SET
  nombre = EXCLUDED.nombre,
  departamento_id = EXCLUDED.departamento_id,
  rol = EXCLUDED.rol,
  activo = EXCLUDED.activo,
  password_hash = EXCLUDED.password_hash,
  actualizado_en = NOW();

SELECT email, rol, activo, (password_hash IS NOT NULL) AS tiene_hash
FROM usuarios
WHERE email = 'brauliobinet28@gmail.com';
