SET client_encoding = 'UTF8';

-- =====================================================================
-- T4-25 · Pruebas de zonas de envío y ubicación del local (evidencia)
--   psql -U postgres -h localhost -d pizzasmart -f database/pruebas/envio_zonas.sql
-- Requiere esquema.sql, datos_demo.sql y migracion_sprint4_envio.sql.
-- Todo ocurre dentro de una transacción que termina en ROLLBACK: NO deja datos de prueba.
--   ENV-01 km_min negativo · ENV-02 km_max <= km_min · ENV-03 tarifa negativa
--   ENV-04 zona activa que se cruza · ENV-05 zonas contiguas (0-3 y 3-6) sí se aceptan
--   ENV-06 zona inactiva puede cruzarse · ENV-07 latitud fuera de rango · ENV-08 longitud fuera de rango
--   ENV-09 segunda fila de configuracion_local · ENV-10 el local tiene coordenadas
--   ENV-11 reactivar una zona que se cruza se rechaza
-- =====================================================================
\pset pager off
BEGIN;
CREATE TEMP TABLE resultados (caso text, resultado text, detalle text);

CREATE FUNCTION pg_temp.espera_rechazo(caso text, sentencia text, esperado text) RETURNS void
LANGUAGE plpgsql AS $f$
BEGIN
  BEGIN
    EXECUTE sentencia;
    INSERT INTO resultados VALUES (caso, 'FALLA', 'La base aceptó datos inválidos');
  EXCEPTION
    WHEN check_violation OR exclusion_violation OR unique_violation THEN
      INSERT INTO resultados VALUES (caso, 'OK', 'Rechazado: ' || SQLERRM);
    WHEN OTHERS THEN
      INSERT INTO resultados VALUES (caso, 'FALLA', 'Error inesperado: ' || SQLERRM);
  END;
END $f$;

DO $d$ BEGIN PERFORM pg_temp.espera_rechazo('ENV-01 km_min negativo',
  $$INSERT INTO zonas_envio (nombre, km_min, km_max, precio) VALUES ('T-neg', -1, 2, 1000)$$, ''); END $d$;
DO $d$ BEGIN PERFORM pg_temp.espera_rechazo('ENV-02 km_max <= km_min',
  $$INSERT INTO zonas_envio (nombre, km_min, km_max, precio) VALUES ('T-inv', 40, 40, 1000)$$, ''); END $d$;
DO $d$ BEGIN PERFORM pg_temp.espera_rechazo('ENV-03 tarifa negativa',
  $$INSERT INTO zonas_envio (nombre, km_min, km_max, precio) VALUES ('T-tar', 40, 41, -5)$$, ''); END $d$;
DO $d$ BEGIN PERFORM pg_temp.espera_rechazo('ENV-04 zona activa que se cruza (2-5 con 0-3)',
  $$INSERT INTO zonas_envio (nombre, km_min, km_max, precio) VALUES ('T-cruce', 2, 5, 1000)$$, ''); END $d$;

DO $$ BEGIN
  BEGIN
    INSERT INTO zonas_envio (nombre, km_min, km_max, precio) VALUES ('T-contigua', 15, 20, 18000);
    INSERT INTO resultados VALUES ('ENV-05 zona contigua (15-20 tras 10-15)', 'OK', 'Aceptada: los límites compartidos no cuentan como cruce');
  EXCEPTION WHEN OTHERS THEN
    INSERT INTO resultados VALUES ('ENV-05 zona contigua (15-20 tras 10-15)', 'FALLA', SQLERRM);
  END;
END $$;

DO $$ BEGIN
  BEGIN
    INSERT INTO zonas_envio (nombre, km_min, km_max, precio, activo) VALUES ('T-inactiva', 1, 4, 1000, FALSE);
    INSERT INTO resultados VALUES ('ENV-06 zona inactiva puede cruzarse', 'OK', 'Aceptada (no está activa)');
  EXCEPTION WHEN OTHERS THEN
    INSERT INTO resultados VALUES ('ENV-06 zona inactiva puede cruzarse', 'FALLA', SQLERRM);
  END;
END $$;

DO $d$ BEGIN PERFORM pg_temp.espera_rechazo('ENV-07 latitud 91',
  $$UPDATE configuracion_local SET latitud = 91 WHERE id = 1$$, ''); END $d$;
DO $d$ BEGIN PERFORM pg_temp.espera_rechazo('ENV-08 longitud -181',
  $$UPDATE configuracion_local SET longitud = -181 WHERE id = 1$$, ''); END $d$;
DO $d$ BEGIN PERFORM pg_temp.espera_rechazo('ENV-09 segunda fila en configuracion_local',
  $$INSERT INTO configuracion_local (id, nombre, direccion, latitud, longitud) VALUES (2, 'Otro', 'X', 1, 1)$$, ''); END $d$;

INSERT INTO resultados
SELECT 'ENV-10 el local tiene coordenadas',
       CASE WHEN count(*) = 1 THEN 'OK' ELSE 'FALLA' END,
       count(*) || ' fila(s) con latitud y longitud'
  FROM configuracion_local WHERE latitud IS NOT NULL AND longitud IS NOT NULL;

DO $d$ BEGIN PERFORM pg_temp.espera_rechazo('ENV-11 reactivar una zona que se cruza',
  $$UPDATE zonas_envio SET activo = TRUE WHERE nombre = 'T-inactiva'$$, ''); END $d$;

SELECT caso, resultado, detalle FROM resultados ORDER BY caso;
SELECT CASE WHEN count(*) FILTER (WHERE resultado = 'FALLA') = 0 THEN 'TODO OK' ELSE 'HAY FALLAS' END AS resumen,
       count(*) AS casos FROM resultados;
ROLLBACK;
