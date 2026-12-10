SET client_encoding = 'UTF8';

-- =====================================================================
-- T2-22 · Auditoría de tablas: tabla `auditoria` + triggers (repetible)
--   psql -U postgres -h localhost -d pizzasmart -v ON_ERROR_STOP=1 -f database/auditoria_triggers.sql
--
-- Cada INSERT / UPDATE / DELETE en pedidos, detalle_pedido, productos,
-- variantes_producto, categorias y usuarios deja una fila en `auditoria`:
-- tabla, id de la fila, operación, datos antes y después, fecha, usuario
-- responsable, IP y user-agent. NUNCA se guarda password_hash.
--
-- Usuario / IP / user-agent los fija el backend en cada petición con
-- set_config('app.usuario_id' | 'app.ip' | 'app.user_agent', ...). Si no
-- hay contexto (psql, scripts, seed) esas tres columnas quedan en NULL.
--
-- Notas:
--  * Se puede ejecutar varias veces (CREATE ... IF NOT EXISTS / DROP TRIGGER IF EXISTS).
--  * Ejecútalo DESPUÉS de esquema.sql y datos_demo.sql: así la carga demo no llena la auditoría.
--  * TRUNCATE no dispara triggers por fila (datos_demo.sql lo usa), por eso no queda registrado.
--  * Un UPDATE que no cambia nada no se registra.
-- =====================================================================

CREATE TABLE IF NOT EXISTS auditoria (
    id               SERIAL PRIMARY KEY,
    tabla            TEXT        NOT NULL,
    fila             BIGINT      NOT NULL,                       -- id del registro afectado
    accion           VARCHAR(10) NOT NULL CHECK (accion IN ('INSERT', 'UPDATE', 'DELETE')),
    fecha            TIMESTAMP   NOT NULL DEFAULT now(),
    usuario_id       INTEGER REFERENCES usuarios (id) ON DELETE SET NULL,  -- quién lo hizo (NULL = sin contexto)
    datos_antiguos   JSONB,                                      -- NULL en INSERT
    datos_nuevos     JSONB,                                      -- NULL en DELETE
    ip               INET,
    user_agent       TEXT,
    detalle          TEXT
);

CREATE INDEX IF NOT EXISTS idx_auditoria_tabla_fila ON auditoria (tabla, fila);
CREATE INDEX IF NOT EXISTS idx_auditoria_fecha      ON auditoria (fecha DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_usuario    ON auditoria (usuario_id);

-- Función genérica de los triggers (excluye password_hash)
CREATE OR REPLACE FUNCTION log_audit_change()
RETURNS TRIGGER AS $$
DECLARE
    v_usuario  INTEGER;
    v_ip       INET;
    v_agente   TEXT;
    v_antes    JSONB;
    v_despues  JSONB;
    v_detalle  TEXT;
BEGIN
    -- Contexto de la petición: un valor ausente o inválido NUNCA debe impedir el cambio auditado.
    BEGIN
        v_usuario := NULLIF(current_setting('app.usuario_id', true), '')::INTEGER;
    EXCEPTION WHEN OTHERS THEN
        v_usuario := NULL;
    END;
    BEGIN
        v_ip := NULLIF(current_setting('app.ip', true), '')::INET;
    EXCEPTION WHEN OTHERS THEN
        v_ip := NULL;
    END;
    v_agente := left(NULLIF(current_setting('app.user_agent', true), ''), 500);

    -- Si el responsable ya no existe (p. ej. se borró a sí mismo) la FK fallaría: se deja en NULL.
    IF v_usuario IS NOT NULL AND NOT EXISTS (SELECT 1 FROM usuarios WHERE id = v_usuario) THEN
        v_usuario := NULL;
    END IF;

    IF TG_OP = 'INSERT' THEN
        v_despues := to_jsonb(NEW) - 'password_hash';
        INSERT INTO auditoria (tabla, fila, accion, usuario_id, datos_nuevos, ip, user_agent)
        VALUES (TG_TABLE_NAME, NEW.id, TG_OP, v_usuario, v_despues, v_ip, v_agente);
        RETURN NEW;

    ELSIF TG_OP = 'UPDATE' THEN
        v_antes   := to_jsonb(OLD) - 'password_hash';
        v_despues := to_jsonb(NEW) - 'password_hash';
        IF (to_jsonb(OLD) -> 'password_hash') IS DISTINCT FROM (to_jsonb(NEW) -> 'password_hash') THEN
            v_detalle := 'password_hash modificado (el valor no se guarda)';
        END IF;
        IF v_antes = v_despues AND v_detalle IS NULL THEN
            RETURN NEW;  -- UPDATE sin cambios reales
        END IF;
        INSERT INTO auditoria (tabla, fila, accion, usuario_id, datos_antiguos, datos_nuevos, ip, user_agent, detalle)
        VALUES (TG_TABLE_NAME, NEW.id, TG_OP, v_usuario, v_antes, v_despues, v_ip, v_agente, v_detalle);
        RETURN NEW;

    ELSIF TG_OP = 'DELETE' THEN
        v_antes := to_jsonb(OLD) - 'password_hash';
        INSERT INTO auditoria (tabla, fila, accion, usuario_id, datos_antiguos, ip, user_agent)
        VALUES (TG_TABLE_NAME, OLD.id, TG_OP, v_usuario, v_antes, v_ip, v_agente);
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Triggers en las 6 tablas solicitadas
DROP TRIGGER IF EXISTS trg_auditoria_pedidos ON pedidos;
CREATE TRIGGER trg_auditoria_pedidos
AFTER INSERT OR UPDATE OR DELETE ON pedidos
FOR EACH ROW EXECUTE FUNCTION log_audit_change();

DROP TRIGGER IF EXISTS trg_auditoria_detalle_pedido ON detalle_pedido;
CREATE TRIGGER trg_auditoria_detalle_pedido
AFTER INSERT OR UPDATE OR DELETE ON detalle_pedido
FOR EACH ROW EXECUTE FUNCTION log_audit_change();

DROP TRIGGER IF EXISTS trg_auditoria_productos ON productos;
CREATE TRIGGER trg_auditoria_productos
AFTER INSERT OR UPDATE OR DELETE ON productos
FOR EACH ROW EXECUTE FUNCTION log_audit_change();

DROP TRIGGER IF EXISTS trg_auditoria_variantes_producto ON variantes_producto;
CREATE TRIGGER trg_auditoria_variantes_producto
AFTER INSERT OR UPDATE OR DELETE ON variantes_producto
FOR EACH ROW EXECUTE FUNCTION log_audit_change();

DROP TRIGGER IF EXISTS trg_auditoria_categorias ON categorias;
CREATE TRIGGER trg_auditoria_categorias
AFTER INSERT OR UPDATE OR DELETE ON categorias
FOR EACH ROW EXECUTE FUNCTION log_audit_change();

DROP TRIGGER IF EXISTS trg_auditoria_usuarios ON usuarios;
CREATE TRIGGER trg_auditoria_usuarios
AFTER INSERT OR UPDATE OR DELETE ON usuarios
FOR EACH ROW EXECUTE FUNCTION log_audit_change();

-- Fin del script
