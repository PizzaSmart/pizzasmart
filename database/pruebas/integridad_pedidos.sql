SET client_encoding = 'UTF8';

-- =====================================================================
-- T2-10 · Cálculos, integridad de relaciones y rollback (evidencia)
--   psql -U postgres -h localhost -d pizzasmart -f database/pruebas/integridad_pedidos.sql
-- Todo ocurre dentro de una transacción que termina en ROLLBACK: NO deja datos de prueba.
-- Cada caso intenta algo que la base DEBE rechazar (o comprueba un cálculo) y anota OK/FALLA.
-- Casos BD-01 a BD-16: nombres propios del área de base de datos (no dependen de las historias de usuario).
--   Totales y cálculo ........ BD-01, BD-07, BD-10, BD-12
--   Límites y duplicados ..... BD-02, BD-03
--   Llaves foráneas .......... BD-05, BD-06, BD-15 (variante de otro producto)
--   Rollback / todo o nada ... BD-04, BD-13 (variante inactiva), BD-14 (precio cambiado)
--   Reglas de entrega/cupón .. BD-08, BD-09, BD-11, BD-16 (correo en minúsculas)
-- BD-13 y BD-14 simulan que el servidor revalida antes de confirmar: la base no sabe qué precio vio el cliente
-- ni devuelve el HTTP 409 (eso lo prueba el backend). Aquí se comprueba que al abortar NO quede nada guardado.
-- Requiere haber cargado esquema.sql y datos_demo.sql.
-- =====================================================================
\pset pager off
BEGIN;
CREATE TEMP TABLE resultados (caso text, resultado text, detalle text);

-- BD-01 · Total que no cuadra con subtotal - descuento + envío
DO $$ BEGIN
  BEGIN
    INSERT INTO pedidos (nombre_cliente, tipo_entrega, direccion_envio, zona_envio_id, subtotal, descuento, costo_envio, total)
    VALUES ('Prueba', 'DOMICILIO', 'Calle 1 # 2-3', 1, 100000, 0, 5000, 999);
    INSERT INTO resultados VALUES ('BD-01 total incoherente', 'FALLA', 'La base aceptó un total que no cuadra');
  EXCEPTION WHEN check_violation THEN
    INSERT INTO resultados VALUES ('BD-01 total incoherente', 'OK', 'Rechazado por ck_pedidos_total');
  WHEN OTHERS THEN   -- si algo inesperado pasa, se anota y la prueba sigue
    INSERT INTO resultados VALUES ('BD-01 total incoherente', 'FALLA', 'Error inesperado: ' || SQLERRM);
  END;
END $$;

-- BD-02 · Cantidad fuera de 1..10 en una línea
DO $$ BEGIN
  BEGIN
    INSERT INTO detalle_pedido (pedido_id, producto_id, variante_id, nombre_producto_historico, nombre_variante_historico, cantidad, precio_unitario_historico)
    VALUES (1050, 1, 1, 'Pamplona', 'Personal', 11, 28900);
    INSERT INTO resultados VALUES ('BD-02 cantidad 11', 'FALLA', 'La base aceptó 11 unidades');
  EXCEPTION WHEN check_violation THEN
    INSERT INTO resultados VALUES ('BD-02 cantidad 11', 'OK', 'Rechazada (CHECK 1..10)');
  WHEN OTHERS THEN   -- si algo inesperado pasa, se anota y la prueba sigue
    INSERT INTO resultados VALUES ('BD-02 cantidad 11', 'FALLA', 'Error inesperado: ' || SQLERRM);
  END;
END $$;

-- BD-03 · Misma pizza y tamaño dos veces en el mismo pedido
DO $$ BEGIN
  BEGIN
    INSERT INTO detalle_pedido (pedido_id, producto_id, variante_id, nombre_producto_historico, nombre_variante_historico, cantidad, precio_unitario_historico)
    VALUES (1050, 1, 2, 'Pamplona', 'Mediana', 1, 38900);   -- 1050 ya tiene Pamplona Mediana
    INSERT INTO resultados VALUES ('BD-03 línea repetida', 'FALLA', 'La base aceptó la línea duplicada');
  EXCEPTION WHEN unique_violation THEN
    INSERT INTO resultados VALUES ('BD-03 línea repetida', 'OK', 'Rechazada (UNIQUE pedido+variante): hay que sumar cantidades');
  WHEN OTHERS THEN   -- si algo inesperado pasa, se anota y la prueba sigue
    INSERT INTO resultados VALUES ('BD-03 línea repetida', 'FALLA', 'Error inesperado: ' || SQLERRM);
  END;
END $$;

-- BD-04 · ROLLBACK: pedido válido + línea inválida => no debe quedar el pedido
DO $$
DECLARE antes int; despues int;
BEGIN
  SELECT count(*) INTO antes FROM pedidos;
  BEGIN
    INSERT INTO pedidos (id, nombre_cliente, tipo_entrega, direccion_envio, zona_envio_id, subtotal, descuento, costo_envio, total)
    VALUES (99999, 'Prueba rollback', 'DOMICILIO', 'Calle 1 # 2-3', 1, 38900, 0, 5000, 43900);
    INSERT INTO detalle_pedido (pedido_id, producto_id, variante_id, nombre_producto_historico, nombre_variante_historico, cantidad, precio_unitario_historico)
    VALUES (99999, 1, 2, 'Pamplona', 'Mediana', 11, 38900);   -- viola el CHECK
  EXCEPTION WHEN check_violation THEN
    NULL;  -- el bloque se deshace completo, incluido el pedido
  END;
  SELECT count(*) INTO despues FROM pedidos;
  INSERT INTO resultados VALUES ('BD-04 rollback', CASE WHEN antes = despues THEN 'OK' ELSE 'FALLA' END,
                                 format('pedidos antes=%s después=%s', antes, despues));
END $$;

-- BD-05 · Línea que apunta a un pedido que no existe
DO $$ BEGIN
  BEGIN
    INSERT INTO detalle_pedido (pedido_id, producto_id, variante_id, nombre_producto_historico, nombre_variante_historico, cantidad, precio_unitario_historico)
    VALUES (424242, 1, 2, 'Pamplona', 'Mediana', 1, 38900);
    INSERT INTO resultados VALUES ('BD-05 línea sin pedido', 'FALLA', 'La base aceptó una línea huérfana');
  EXCEPTION WHEN foreign_key_violation THEN
    INSERT INTO resultados VALUES ('BD-05 línea sin pedido', 'OK', 'Rechazada (FK a pedidos)');
  WHEN OTHERS THEN   -- si algo inesperado pasa, se anota y la prueba sigue
    INSERT INTO resultados VALUES ('BD-05 línea sin pedido', 'FALLA', 'Error inesperado: ' || SQLERRM);
  END;
END $$;

-- BD-06 · No se puede borrar un producto que ya está en pedidos
DO $$ BEGIN
  BEGIN
    DELETE FROM productos WHERE id = 1;
    INSERT INTO resultados VALUES ('BD-06 borrar producto vendido', 'FALLA', 'La base permitió borrarlo');
  EXCEPTION WHEN restrict_violation OR foreign_key_violation THEN   -- RESTRICT lanza 23001 (restrict_violation)
    INSERT INTO resultados VALUES ('BD-06 borrar producto vendido', 'OK', 'Rechazado (ON DELETE RESTRICT): se desactiva con activo = FALSE');
  WHEN OTHERS THEN   -- si algo inesperado pasa, se anota y la prueba sigue
    INSERT INTO resultados VALUES ('BD-06 borrar producto vendido', 'FALLA', 'Error inesperado: ' || SQLERRM);
  END;
END $$;

-- BD-07 · Precio histórico: subir el catálogo NO cambia pedidos ya hechos
DO $$
DECLARE precio_linea numeric; total_pedido numeric;
BEGIN
  UPDATE productos SET precio_base = precio_base + 10000 WHERE id = 1;
  SELECT precio_unitario_historico INTO precio_linea FROM detalle_pedido WHERE pedido_id = 1050 AND variante_id = 2;
  SELECT total INTO total_pedido FROM pedidos WHERE id = 1050;
  INSERT INTO resultados VALUES ('BD-07 precio histórico',
    CASE WHEN precio_linea = 38900 AND total_pedido = 76800 THEN 'OK' ELSE 'FALLA' END,
    format('línea=%s total=%s (esperado 38900 y 76800)', precio_linea, total_pedido));
  UPDATE productos SET precio_base = precio_base - 10000 WHERE id = 1;   -- deja el catálogo como estaba
END $$;

-- BD-08 · Estado fuera de PENDIENTE / EN_PREPARACION / ENTREGADO
DO $$ BEGIN
  BEGIN
    UPDATE pedidos SET estado = 'VOLANDO' WHERE id = 1050;
    INSERT INTO resultados VALUES ('BD-08 estado inválido', 'FALLA', 'La base aceptó VOLANDO');
  EXCEPTION WHEN check_violation THEN
    INSERT INTO resultados VALUES ('BD-08 estado inválido', 'OK', 'Rechazado (CHECK de estado)');
  WHEN OTHERS THEN   -- si algo inesperado pasa, se anota y la prueba sigue
    INSERT INTO resultados VALUES ('BD-08 estado inválido', 'FALLA', 'Error inesperado: ' || SQLERRM);
  END;
END $$;

-- BD-09 · Domicilio sin dirección
DO $$ BEGIN
  BEGIN
    INSERT INTO pedidos (nombre_cliente, tipo_entrega, zona_envio_id, subtotal, descuento, costo_envio, total)
    VALUES ('Prueba', 'DOMICILIO', 1, 100, 0, 5000, 5100);
    INSERT INTO resultados VALUES ('BD-09 domicilio sin dirección', 'FALLA', 'La base aceptó un domicilio sin dirección');
  EXCEPTION WHEN check_violation THEN
    INSERT INTO resultados VALUES ('BD-09 domicilio sin dirección', 'OK', 'Rechazado (ck_pedidos_direccion)');
  WHEN OTHERS THEN   -- si algo inesperado pasa, se anota y la prueba sigue
    INSERT INTO resultados VALUES ('BD-09 domicilio sin dirección', 'FALLA', 'Error inesperado: ' || SQLERRM);
  END;
END $$;

-- BD-10 · Cálculo con cupón: 10 % de 106.700 = 10.670; total = 106.700 - 10.670 + 5.000 = 101.030
DO $$ BEGIN
  BEGIN
    INSERT INTO pedidos (id, nombre_cliente, tipo_entrega, direccion_envio, zona_envio_id, subtotal, cupon_codigo, cupon_porcentaje, descuento, costo_envio, total)
    VALUES (99998, 'Prueba cupón', 'DOMICILIO', 'Calle 1 # 2-3', 1, 106700, 'PIZZA10', 10, 10670, 5000, 101030);
    INSERT INTO resultados VALUES ('BD-10 cálculo con cupón', 'OK', 'Aceptado: 106700 - 10670 + 5000 = 101030');
  EXCEPTION WHEN check_violation THEN
    INSERT INTO resultados VALUES ('BD-10 cálculo con cupón', 'FALLA', 'La base rechazó un pedido bien calculado');
  WHEN OTHERS THEN   -- si algo inesperado pasa, se anota y la prueba sigue
    INSERT INTO resultados VALUES ('BD-10 cálculo con cupón', 'FALLA', 'Error inesperado: ' || SQLERRM);
  END;
END $$;

-- BD-11 · Cupón sin porcentaje guardado
DO $$ BEGIN
  BEGIN
    INSERT INTO pedidos (nombre_cliente, tipo_entrega, direccion_envio, zona_envio_id, subtotal, cupon_codigo, descuento, costo_envio, total)
    VALUES ('Prueba', 'DOMICILIO', 'Calle 1 # 2-3', 1, 1000, 'PIZZA10', 100, 5000, 5900);
    INSERT INTO resultados VALUES ('BD-11 cupón sin porcentaje', 'FALLA', 'La base aceptó cupón sin porcentaje');
  EXCEPTION WHEN check_violation THEN
    INSERT INTO resultados VALUES ('BD-11 cupón sin porcentaje', 'OK', 'Rechazado (ck_pedidos_cupon)');
  WHEN OTHERS THEN   -- si algo inesperado pasa, se anota y la prueba sigue
    INSERT INTO resultados VALUES ('BD-11 cupón sin porcentaje', 'FALLA', 'Error inesperado: ' || SQLERRM);
  END;
END $$;

-- BD-12 · HU-04 criterio 1: pedido válido se registra COMPLETO (cabecera + detalles), total correcto y código PS-<id>
DO $$
DECLARE nuevo int; lineas int; suma numeric; tot numeric;
BEGIN
  BEGIN
    INSERT INTO pedidos (nombre_cliente, tipo_entrega, direccion_envio, zona_envio_id, subtotal, descuento, costo_envio, total)
    VALUES ('Prueba HU-04', 'DOMICILIO', 'Calle 1 # 2-3', 1, 71800, 0, 5000, 76800) RETURNING id INTO nuevo;
    INSERT INTO detalle_pedido (pedido_id, producto_id, variante_id, nombre_producto_historico, nombre_variante_historico, cantidad, precio_unitario_historico)
    VALUES (nuevo, 1, 2, 'Pamplona', 'Mediana', 1, 38900),
           (nuevo, 4, 11, 'Margarita', 'Mediana', 1, 32900);
    SELECT count(*), sum(cantidad * precio_unitario_historico) INTO lineas, suma FROM detalle_pedido WHERE pedido_id = nuevo;
    SELECT total INTO tot FROM pedidos WHERE id = nuevo;
    INSERT INTO resultados VALUES ('BD-12 pedido atómico con código',
      CASE WHEN lineas = 2 AND suma + 5000 = tot THEN 'OK' ELSE 'FALLA' END,
      format('código=PS-%s líneas=%s suma=%s + envío 5000 = total %s', nuevo, lineas, suma, tot));
  EXCEPTION WHEN OTHERS THEN
    INSERT INTO resultados VALUES ('BD-12 pedido atómico con código', 'FALLA', 'Error inesperado: ' || SQLERRM);
  END;
END $$;

-- BD-13 · HU-04 criterio 3: variante inactiva => el servidor aborta y NO queda ningún registro parcial
DO $$
DECLARE p_antes int; d_antes int; p_despues int; d_despues int; sigue_activa boolean;
BEGIN
  SELECT count(*) INTO p_antes FROM pedidos;
  SELECT count(*) INTO d_antes FROM detalle_pedido;
  BEGIN
    UPDATE variantes_producto SET activo = FALSE WHERE id = 2;          -- la variante deja de estar activa
    INSERT INTO pedidos (id, nombre_cliente, tipo_entrega, direccion_envio, zona_envio_id, subtotal, descuento, costo_envio, total)
    VALUES (99997, 'Prueba inactiva', 'DOMICILIO', 'Calle 1 # 2-3', 1, 38900, 0, 5000, 43900);
    INSERT INTO detalle_pedido (pedido_id, producto_id, variante_id, nombre_producto_historico, nombre_variante_historico, cantidad, precio_unitario_historico)
    VALUES (99997, 1, 2, 'Pamplona', 'Mediana', 1, 38900);
    IF EXISTS (SELECT 1 FROM detalle_pedido d JOIN variantes_producto v ON v.id = d.variante_id
               WHERE d.pedido_id = 99997 AND NOT v.activo) THEN
      RAISE EXCEPTION 'VARIANTE_INACTIVA';                               -- revalidación del servidor: aborta todo
    END IF;
  EXCEPTION WHEN raise_exception THEN
    NULL;
  END;
  SELECT count(*) INTO p_despues FROM pedidos;
  SELECT count(*) INTO d_despues FROM detalle_pedido;
  SELECT activo INTO sigue_activa FROM variantes_producto WHERE id = 2;
  INSERT INTO resultados VALUES ('BD-13 variante inactiva sin registro parcial',
    CASE WHEN p_antes = p_despues AND d_antes = d_despues AND sigue_activa THEN 'OK' ELSE 'FALLA' END,
    format('pedidos %s->%s, líneas %s->%s (todo se deshizo)', p_antes, p_despues, d_antes, d_despues));
EXCEPTION WHEN OTHERS THEN
  INSERT INTO resultados VALUES ('BD-13 variante inactiva sin registro parcial', 'FALLA', 'Error inesperado: ' || SQLERRM);
END $$;

-- BD-14 · HU-04 criterio 2: el precio cambió => el servidor responde 409 y el pedido NO se registra
DO $$
DECLARE p_antes int; d_antes int; p_despues int; d_despues int; precio_actual numeric;
BEGIN
  SELECT count(*) INTO p_antes FROM pedidos;
  SELECT count(*) INTO d_antes FROM detalle_pedido;
  BEGIN
    INSERT INTO pedidos (id, nombre_cliente, tipo_entrega, direccion_envio, zona_envio_id, subtotal, descuento, costo_envio, total)
    VALUES (99996, 'Prueba precio', 'DOMICILIO', 'Calle 1 # 2-3', 1, 35000, 0, 5000, 40000);   -- el cliente vio $35.000
    INSERT INTO detalle_pedido (pedido_id, producto_id, variante_id, nombre_producto_historico, nombre_variante_historico, cantidad, precio_unitario_historico)
    VALUES (99996, 1, 2, 'Pamplona', 'Mediana', 1, 35000);
    SELECT p.precio_base + v.precio_adicional INTO precio_actual
      FROM variantes_producto v JOIN productos p ON p.id = v.producto_id WHERE v.id = 2;      -- el catálogo dice $38.900
    IF precio_actual <> 35000 THEN
      RAISE EXCEPTION 'PRECIO_CAMBIADO';                                  -- el servidor responde 409 y aborta
    END IF;
  EXCEPTION WHEN raise_exception THEN
    NULL;
  END;
  SELECT count(*) INTO p_despues FROM pedidos;
  SELECT count(*) INTO d_despues FROM detalle_pedido;
  INSERT INTO resultados VALUES ('BD-14 precio cambiado no se registra',
    CASE WHEN p_antes = p_despues AND d_antes = d_despues THEN 'OK' ELSE 'FALLA' END,
    format('pedidos %s->%s, líneas %s->%s; catálogo=%s, cliente vio 35000', p_antes, p_despues, d_antes, d_despues, precio_actual));
EXCEPTION WHEN OTHERS THEN
  INSERT INTO resultados VALUES ('BD-14 precio cambiado no se registra', 'FALLA', 'Error inesperado: ' || SQLERRM);
END $$;

-- BD-15 · T4-09: una línea no puede apuntar a una variante de OTRO producto (FK compuesta)
DO $$ BEGIN
  BEGIN
    INSERT INTO detalle_pedido (pedido_id, producto_id, variante_id, nombre_producto_historico, nombre_variante_historico, cantidad, precio_unitario_historico)
    VALUES (1044, 4, 2, 'Margarita', 'Mediana', 1, 32900);   -- la variante 2 es de Pamplona (producto 1), no de Margarita (4)
    INSERT INTO resultados VALUES ('BD-15 variante de otro producto', 'FALLA', 'La base aceptó una línea con producto y variante que no se corresponden');
  EXCEPTION WHEN foreign_key_violation THEN
    INSERT INTO resultados VALUES ('BD-15 variante de otro producto', 'OK', 'Rechazada (fk_detalle_producto_variante)');
  WHEN OTHERS THEN   -- si algo inesperado pasa, se anota y la prueba sigue
    INSERT INTO resultados VALUES ('BD-15 variante de otro producto', 'FALLA', 'Error inesperado: ' || SQLERRM);
  END;
END $$;

-- BD-16 · El correo de un usuario debe guardarse en minúsculas (el backend lo asume al buscar por correo)
DO $$ BEGIN
  BEGIN
    INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES ('Prueba Mayúsculas', 'Mayus@Correo.CO', repeat('x', 60), 'CLIENTE');
    INSERT INTO resultados VALUES ('BD-16 correo en mayúsculas', 'FALLA', 'La base aceptó un correo con mayúsculas');
  EXCEPTION WHEN check_violation THEN
    INSERT INTO resultados VALUES ('BD-16 correo en mayúsculas', 'OK', 'Rechazado (ck_usuarios_email_minusculas)');
  WHEN OTHERS THEN
    INSERT INTO resultados VALUES ('BD-16 correo en mayúsculas', 'FALLA', 'Error inesperado: ' || SQLERRM);
  END;
END $$;

SELECT caso, resultado, detalle FROM resultados ORDER BY caso;
SELECT count(*) FILTER (WHERE resultado = 'OK') AS ok, count(*) FILTER (WHERE resultado <> 'OK') AS fallas FROM resultados;

ROLLBACK;   -- no queda nada de la prueba
\echo 'Pedidos después de la prueba (conteo informativo; comparar con el conteo inicial):'
SELECT count(*) AS pedidos FROM pedidos;
