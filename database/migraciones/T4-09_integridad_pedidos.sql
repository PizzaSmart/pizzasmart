SET client_encoding = 'UTF8';
-- T4-09: refuerza la integridad entre producto y variante de cada detalle y el correo en minúsculas.
-- Ejecutar sobre una base existente después de respaldarla.
-- Idempotente: puede ejecutarse más de una vez.
-- psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migraciones/T4-09_integridad_pedidos.sql

BEGIN;

-- La FK compuesta necesita una clave única correspondiente en la tabla padre.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'uq_variantes_producto_id'
          AND conrelid = 'variantes_producto'::regclass
    ) THEN
        ALTER TABLE variantes_producto
            ADD CONSTRAINT uq_variantes_producto_id UNIQUE (producto_id, id);
    END IF;
END $$;

-- Evita asociar una línea a una variante que pertenezca a otro producto.
-- Si existen datos inconsistentes previos, PostgreSQL rechazará la FK:
-- corregir esos registros antes de volver a ejecutar la migración.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_detalle_producto_variante'
          AND conrelid = 'detalle_pedido'::regclass
    ) THEN
        ALTER TABLE detalle_pedido
            ADD CONSTRAINT fk_detalle_producto_variante
            FOREIGN KEY (producto_id, variante_id)
            REFERENCES variantes_producto (producto_id, id)
            ON DELETE RESTRICT;
    END IF;
END $$;

-- Correo siempre en minúsculas: el backend lo guarda así y busca por ese valor.
-- Si ya hay correos con mayúsculas se pasan a minúsculas primero.
UPDATE usuarios SET email = lower(email) WHERE email <> lower(email);
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_usuarios_email_minusculas' AND conrelid = 'usuarios'::regclass
    ) THEN
        ALTER TABLE usuarios ADD CONSTRAINT ck_usuarios_email_minusculas CHECK (email = lower(email));
    END IF;
END $$;

COMMIT;
