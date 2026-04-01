-- Triggers para actualizado_en y fecha_cierre.
-- Ejecutar después de 001_esquema_inicial.sql.
-- Ver: backend/docs/diseno-bd.md (sección Triggers).

-- Función: actualizar actualizado_en al modificar la fila
CREATE OR REPLACE FUNCTION actualizar_actualizado_en()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.actualizado_en = NOW();
  RETURN NEW;
END;
$$;

-- Trigger en usuarios
CREATE TRIGGER tr_usuarios_actualizado_en
  BEFORE UPDATE ON usuarios
  FOR EACH ROW
  EXECUTE PROCEDURE actualizar_actualizado_en();

-- Trigger en tickets (actualizado_en + fecha_cierre cuando finaliza o cancela)
CREATE OR REPLACE FUNCTION actualizar_ticket_en_update()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.actualizado_en = NOW();
  IF OLD.estado IS DISTINCT FROM NEW.estado
     AND NEW.estado IN ('finalizado', 'cancelado')
     AND NEW.fecha_cierre IS NULL THEN
    NEW.fecha_cierre = NOW();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER tr_tickets_actualizado_en_y_fecha_cierre
  BEFORE UPDATE ON tickets
  FOR EACH ROW
  EXECUTE PROCEDURE actualizar_ticket_en_update();
