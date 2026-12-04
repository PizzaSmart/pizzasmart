SET client_encoding = 'UTF8';

-- =====================================================================
-- PizzaSmart · Datos de demostración · Sprint 2 (idénticos al mockup V6)
-- Archivo guardado en UTF-8 (sin BOM).
--
-- ¡OJO! Es solo para DEMO/BETA: BORRA el contenido de las 9 tablas del catálogo y pedidos
-- (NO toca usuarios) y lo vuelve a cargar. No lo ejecutes sobre datos reales.
-- Orden de carga:  1) esquema.sql   2) python -m scripts.crear_usuarios --demo   3) este archivo
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/datos_demo.sql
--
-- Contenido (igual que el mockup PizzaSmart_V6.html):
--   * 5 categorías en este orden: Clásicas, Especiales, Vegetarianas, Picantes y Postres
--     («Postres» queda vacía a propósito: estado «sin productos»).
--   * 6 pizzas activas + 1 inactiva (Hawaiana). Navarra está ACTIVA pero NO DISPONIBLE
--     (se ve en el menú con la etiqueta «No disponible» y no se puede pedir).
--   * Tamaños: Personal 25 cm (precio base - 10.000), Mediana 33 cm (precio base) y
--     Familiar 40 cm (precio base + 16.000). El precio «Desde» es el del tamaño más barato.
--   * Las 3 cuentas demo (cliente@, empleado@ y admin@pizzasmart.co) NO se crean aquí:
--     las crea el backend con  python -m scripts.crear_usuarios --demo  (se ejecuta ANTES).
--     Los pedidos de Camila Rojas se ligan a su usuario buscándolo por correo.
--   * 4 zonas de envío, 2 cupones y los 6 pedidos del mockup (PS-1044 ... PS-1050).
--     Cada pedido cuesta  subtotal + 5.000 de envío (Zona cercana).
-- Las imágenes viven en frontend/public/img (rutas /img/pizza-N.jpg).
-- =====================================================================

BEGIN;

-- Exige que el backend ya haya creado las cuentas demo (no las crea ni las borra este archivo).
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM usuarios WHERE email = 'cliente@pizzasmart.co') THEN
        RAISE EXCEPTION 'Falta cliente@pizzasmart.co. Ejecuta primero: python -m scripts.crear_usuarios --demo';
    END IF;
END $$;

TRUNCATE detalle_pedido, pedidos, cupones, zonas_envio, productos_ingredientes, variantes_producto,
         productos, ingredientes, categorias RESTART IDENTITY;


-- Categorías (orden = orden del menú)
INSERT INTO categorias (id, nombre, descripcion, orden, activo) VALUES
  (1, 'Clásicas', 'Las recetas de siempre.', 1, TRUE),
  (2, 'Especiales', 'Recetas de la casa con ingredientes seleccionados.', 2, TRUE),
  (3, 'Vegetarianas', 'Sin carne, con mucho sabor.', 3, TRUE),
  (4, 'Picantes', 'Para quienes piden más fuego.', 4, TRUE),
  (5, 'Postres', 'Para cerrar con algo dulce (próximamente).', 5, TRUE);

-- Ingredientes
INSERT INTO ingredientes (id, nombre, es_vegetariano, calorias_aprox) VALUES
  (1, 'Chorizo pamplonica', FALSE, 230),
  (2, 'Mozzarella', TRUE, 85),
  (3, 'Pimiento del piquillo', TRUE, 20),
  (4, 'Salsa de tomate', TRUE, 30),
  (5, 'Jamón serrano', FALSE, 110),
  (6, 'Espárragos', TRUE, 20),
  (7, 'Rúcula', TRUE, 5),
  (8, 'Parmesano', TRUE, 110),
  (9, 'Champiñones', TRUE, 15),
  (10, 'Pimentón', TRUE, 25),
  (11, 'Cebolla morada', TRUE, 30),
  (12, 'Aceitunas', TRUE, 45),
  (13, 'Tomate San Marzano', TRUE, 25),
  (14, 'Fior di latte', TRUE, 85),
  (15, 'Albahaca', TRUE, 5),
  (16, 'Salami picante', FALSE, 140),
  (17, 'Jalapeño', TRUE, 10),
  (18, 'Miel picante', TRUE, 60),
  (19, 'Gorgonzola', TRUE, 100),
  (20, 'Provolone', TRUE, 95),
  (21, 'Jamón', FALSE, 95),
  (22, 'Piña', TRUE, 40);

-- Productos (precio_base = precio de la Mediana)
INSERT INTO productos (id, categoria_id, nombre, descripcion, precio_base, imagen_url, activo, disponible) VALUES
  (1, 2, 'Pamplona', 'Chorizo pamplonica, mozzarella y pimiento del piquillo sobre salsa de tomate artesanal.', 38900.00, '/img/pizza-1.jpg', TRUE, TRUE),
  (2, 2, 'Navarra', 'Jamón serrano, espárragos, rúcula fresca y parmesano.', 42900.00, '/img/pizza-2.jpg', TRUE, FALSE),
  (3, 3, 'Vegetariana', 'Champiñones, pimentón, cebolla morada y aceitunas.', 36900.00, '/img/pizza-3.jpg', TRUE, TRUE),
  (4, 1, 'Margarita', 'Tomate San Marzano, fior di latte y albahaca fresca.', 32900.00, '/img/pizza-4.jpg', TRUE, TRUE),
  (5, 4, 'Diablo', 'Salami picante, jalapeño, mozzarella y miel picante.', 40900.00, '/img/pizza-5.jpg', TRUE, TRUE),
  (6, 1, 'Cuatro quesos', 'Mozzarella, gorgonzola, parmesano y provolone.', 41900.00, '/img/pizza-6.jpg', TRUE, TRUE),
  (7, 2, 'Hawaiana', 'Jamón, piña y mozzarella.', 35900.00, '/img/pizza-7.jpg', FALSE, TRUE);

-- Ingredientes de cada producto
INSERT INTO productos_ingredientes (producto_id, ingrediente_id) VALUES
  (1, 1),
  (1, 2),
  (1, 3),
  (1, 4),
  (2, 5),
  (2, 6),
  (2, 7),
  (2, 8),
  (2, 2),
  (3, 9),
  (3, 10),
  (3, 11),
  (3, 12),
  (3, 2),
  (4, 13),
  (4, 14),
  (4, 15),
  (5, 16),
  (5, 17),
  (5, 2),
  (5, 18),
  (6, 2),
  (6, 19),
  (6, 8),
  (6, 20),
  (7, 21),
  (7, 22),
  (7, 2);

-- Tamaños: precio_adicional se suma al precio base (Personal es negativo)
INSERT INTO variantes_producto (id, producto_id, nombre_variante, diametro_cm, precio_adicional, activo) VALUES
  (1, 1, 'Personal', 25, -10000.00, TRUE),
  (2, 1, 'Mediana', 33, 0.00, TRUE),
  (3, 1, 'Familiar', 40, 16000.00, TRUE),
  (4, 2, 'Personal', 25, -10000.00, TRUE),
  (5, 2, 'Mediana', 33, 0.00, TRUE),
  (6, 2, 'Familiar', 40, 16000.00, TRUE),
  (7, 3, 'Personal', 25, -10000.00, TRUE),
  (8, 3, 'Mediana', 33, 0.00, TRUE),
  (9, 3, 'Familiar', 40, 16000.00, TRUE),
  (10, 4, 'Personal', 25, -10000.00, TRUE),
  (11, 4, 'Mediana', 33, 0.00, TRUE),
  (12, 4, 'Familiar', 40, 16000.00, TRUE),
  (13, 5, 'Personal', 25, -10000.00, TRUE),
  (14, 5, 'Mediana', 33, 0.00, TRUE),
  (15, 5, 'Familiar', 40, 16000.00, TRUE),
  (16, 6, 'Personal', 25, -10000.00, TRUE),
  (17, 6, 'Mediana', 33, 0.00, TRUE),
  (18, 6, 'Familiar', 40, 16000.00, TRUE),
  (19, 7, 'Personal', 25, -10000.00, TRUE),
  (20, 7, 'Mediana', 33, 0.00, TRUE),
  (21, 7, 'Familiar', 40, 16000.00, TRUE);

-- Zonas de envío (domicilio)
INSERT INTO zonas_envio (id, nombre, km_min, km_max, precio, activo) VALUES
  (1, 'Zona cercana', 0, 3, 5000.00, TRUE),
  (2, 'Zona intermedia', 3, 6, 7500.00, TRUE),
  (3, 'Zona extendida', 6, 10, 11000.00, TRUE),
  (4, 'Perímetro exterior', 10, 15, 15000.00, TRUE);

-- Cupones
INSERT INTO cupones (id, codigo, porcentaje, activo) VALUES
  (1, 'PIZZA10', 10, TRUE),
  (2, 'PRIMERPEDIDO', 10, TRUE);

-- Pedidos del mockup. Los de Camila Rojas quedan ligados a su usuario; el resto son de invitados.
INSERT INTO pedidos (id, usuario_id, nombre_cliente, email_cliente, telefono_cliente, tipo_entrega, direccion_envio, zona_envio_id, metodo_pago, estado, subtotal, cupon_codigo, cupon_porcentaje, descuento, costo_envio, total, creado_en, actualizado_en) VALUES
  (1044, (SELECT id FROM usuarios WHERE email = 'cliente@pizzasmart.co'), 'Camila Rojas', 'cliente@pizzasmart.co', '3005550198', 'DOMICILIO', 'Calle 106 # 18A–32', 1, 'TARJETA', 'ENTREGADO', 41900.00, NULL, NULL, 0.00, 5000.00, 46900.00, '2026-11-10 20:10', '2026-11-10 20:58'),
  (1046, NULL, 'Marta Vidal', 'marta@correo.co', '3005550198', 'DOMICILIO', 'Calle 106 # 18A–32', 1, 'TARJETA', 'ENTREGADO', 128700.00, NULL, NULL, 0.00, 5000.00, 133700.00, '2026-11-12 12:30', '2026-11-12 13:15'),
  (1047, NULL, 'Andrés Mejía', 'andres@correo.co', '3005550198', 'DOMICILIO', 'Calle 106 # 18A–32', 1, 'TARJETA', 'ENTREGADO', 156600.00, NULL, NULL, 0.00, 5000.00, 161600.00, '2026-11-12 13:05', '2026-11-12 13:52'),
  (1048, NULL, 'Sofía Navarro', 'sofia@correo.co', '3005550198', 'DOMICILIO', 'Calle 106 # 18A–32', 1, 'TARJETA', 'ENTREGADO', 118700.00, NULL, NULL, 0.00, 5000.00, 123700.00, '2026-11-12 13:40', '2026-11-12 14:22'),
  (1049, NULL, 'Valentina Pérez', 'valentina@correo.co', '3005550198', 'DOMICILIO', 'Calle 106 # 18A–32', 1, 'TARJETA', 'EN_PREPARACION', 114700.00, NULL, NULL, 0.00, 5000.00, 119700.00, '2026-11-12 14:20', '2026-11-12 14:31'),
  (1050, (SELECT id FROM usuarios WHERE email = 'cliente@pizzasmart.co'), 'Camila Rojas', 'cliente@pizzasmart.co', '3005550198', 'DOMICILIO', 'Calle 106 # 18A–32', 1, 'TARJETA', 'PENDIENTE', 71800.00, NULL, NULL, 0.00, 5000.00, 76800.00, '2026-11-12 14:36', '2026-11-12 14:36');

-- Detalle con nombre y precio unitario HISTÓRICOS
INSERT INTO detalle_pedido (pedido_id, producto_id, variante_id, nombre_producto_historico, nombre_variante_historico, cantidad, precio_unitario_historico) VALUES
  (1044, 6, 17, 'Cuatro quesos', 'Mediana', 1, 41900.00),
  (1046, 1, 3, 'Pamplona', 'Familiar', 1, 54900.00),
  (1046, 3, 8, 'Vegetariana', 'Mediana', 2, 36900.00),
  (1047, 4, 11, 'Margarita', 'Mediana', 3, 32900.00),
  (1047, 6, 18, 'Cuatro quesos', 'Familiar', 1, 57900.00),
  (1048, 1, 2, 'Pamplona', 'Mediana', 2, 38900.00),
  (1048, 5, 14, 'Diablo', 'Mediana', 1, 40900.00),
  (1049, 3, 9, 'Vegetariana', 'Familiar', 1, 52900.00),
  (1049, 5, 13, 'Diablo', 'Personal', 2, 30900.00),
  (1050, 1, 2, 'Pamplona', 'Mediana', 1, 38900.00),
  (1050, 4, 11, 'Margarita', 'Mediana', 1, 32900.00);

-- Las secuencias continúan después de los ids insertados a mano
-- (el próximo pedido será el PS-1051, como en el mockup).
SELECT setval(pg_get_serial_sequence('categorias', 'id'), (SELECT MAX(id) FROM categorias));
SELECT setval(pg_get_serial_sequence('ingredientes', 'id'), (SELECT MAX(id) FROM ingredientes));
SELECT setval(pg_get_serial_sequence('productos', 'id'), (SELECT MAX(id) FROM productos));
SELECT setval(pg_get_serial_sequence('variantes_producto', 'id'), (SELECT MAX(id) FROM variantes_producto));
SELECT setval(pg_get_serial_sequence('zonas_envio', 'id'), (SELECT MAX(id) FROM zonas_envio));
SELECT setval(pg_get_serial_sequence('cupones', 'id'), (SELECT MAX(id) FROM cupones));
SELECT setval(pg_get_serial_sequence('pedidos', 'id'), (SELECT MAX(id) FROM pedidos));
SELECT setval(pg_get_serial_sequence('detalle_pedido', 'id'), (SELECT MAX(id) FROM detalle_pedido));

COMMIT;
