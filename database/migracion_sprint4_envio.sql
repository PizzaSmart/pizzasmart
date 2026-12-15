SET client_encoding = 'UTF8';

-- =====================================================================
-- T4-25 · Envío por zonas: zonas sin cruces + ubicación del local (repetible)
--   psql -U postgres -h localhost -d pizzasmart -v ON_ERROR_STOP=1 -f database/migracion_sprint4_envio.sql
--
-- 1) zonas_envio: ya exige km_min >= 0, km_max > km_min y precio >= 0 (esquema.sql).
--    Aquí se añade la restricción `ex_zonas_envio_sin_cruce`: dos zonas ACTIVAS no pueden
--    cubrir los mismos kilómetros. Cada zona se lee como el intervalo (km_min, km_max]:
--    0–3 y 3–6 NO se cruzan (los 3,0 km caen en la primera), 0–3 y 2–5 sí.
-- 2) configuracion_local: una sola fila con nombre, dirección y coordenadas del local.
--    Es el punto desde el cual se mide la distancia al cliente (T4-28).
--    Las coordenadas sembradas son un EJEMPLO: se corrigen con el UPDATE de abajo.
--
-- Notas:
--  * Se puede ejecutar varias veces y sobre una base con datos (no borra nada).
--  * Si ya existen zonas activas que se cruzan, la migración se detiene con un mensaje claro
--    y no cambia nada (todo corre en una transacción).
--  * No requiere extensiones: los rangos numéricos ya traen índice GiST.
--  * Para cambiar la ubicación real del local:
--      UPDATE configuracion_local SET latitud = 7.0000, longitud = -72.0000,
--             direccion = 'Calle 106 # 18A-32', actualizado_en = now() WHERE id = 1;
-- =====================================================================
BEGIN;

-- ---- 1) Zonas sin cruces ------------------------------------------------
DO $$
DECLARE
    cruce RECORD;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                     WHERE conname = 'ex_zonas_envio_sin_cruce' AND conrelid = to_regclass('zonas_envio')) THEN
        SELECT a.nombre AS zona_a, b.nombre AS zona_b INTO cruce
          FROM zonas_envio a
          JOIN zonas_envio b ON a.id < b.id AND a.activo AND b.activo
                            AND numrange(a.km_min, a.km_max, '(]') && numrange(b.km_min, b.km_max, '(]')
         LIMIT 1;
        IF FOUND THEN
            RAISE EXCEPTION 'Hay zonas activas que se cruzan: "%" y "%". Corrígelas o desactiva una y vuelve a ejecutar.',
                cruce.zona_a, cruce.zona_b;
        END IF;
        ALTER TABLE zonas_envio
            ADD CONSTRAINT ex_zonas_envio_sin_cruce
            EXCLUDE USING gist (numrange(km_min, km_max, '(]') WITH &&) WHERE (activo);
    END IF;
END $$;

-- ---- 2) Ubicación del local --------------------------------------------
CREATE TABLE IF NOT EXISTS configuracion_local (
    id             SMALLINT PRIMARY KEY CHECK (id = 1),          -- una sola fila
    nombre         VARCHAR(80)  NOT NULL,
    direccion      VARCHAR(200) NOT NULL,
    latitud        NUMERIC(9, 6) NOT NULL CHECK (latitud  BETWEEN -90  AND 90),
    longitud       NUMERIC(9, 6) NOT NULL CHECK (longitud BETWEEN -180 AND 180),
    actualizado_en TIMESTAMP NOT NULL DEFAULT now()
);

-- Coordenadas de EJEMPLO (Pamplona, Norte de Santander): confirmar con el local real.
INSERT INTO configuracion_local (id, nombre, direccion, latitud, longitud)
VALUES (1, 'PizzaSmart', 'Calle 106 # 18A-32', 7.375600, -72.647900)
ON CONFLICT (id) DO NOTHING;

COMMIT;
