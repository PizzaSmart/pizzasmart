SET client_encoding = 'UTF8';

-- =====================================================================
-- PizzaSmart · Migración Sprint 1 -> Sprint 2 (T2-09, T2-22)
-- Solo para una base que YA tiene las 8 tablas del Sprint 1.
-- Una base nueva usa directamente database/esquema.sql.
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/migracion_sprint2.sql
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/datos_demo.sql
--
-- Es transaccional: si algo falla, no queda nada a medias.
-- =====================================================================
BEGIN;

-- usuarios: roles definitivos (los usuarios existentes se normalizan a CLIENTE)
UPDATE usuarios SET rol = 'ADMIN' WHERE rol = 'ADMINISTRADOR';
UPDATE usuarios SET rol = 'CLIENTE' WHERE rol NOT IN ('CLIENTE', 'EMPLEADO', 'ADMIN');
ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS ck_usuarios_rol;
ALTER TABLE usuarios ADD CONSTRAINT ck_usuarios_rol CHECK (rol IN ('CLIENTE', 'EMPLEADO', 'ADMIN'));

-- catálogo
ALTER TABLE categorias         ADD COLUMN IF NOT EXISTS orden SMALLINT NOT NULL DEFAULT 0;
ALTER TABLE productos          ADD COLUMN IF NOT EXISTS disponible BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE variantes_producto ADD COLUMN IF NOT EXISTS diametro_cm SMALLINT;
ALTER TABLE variantes_producto ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS zonas_envio (
    id SERIAL PRIMARY KEY, nombre VARCHAR(60) NOT NULL UNIQUE,
    km_min NUMERIC(5, 1) NOT NULL CHECK (km_min >= 0), km_max NUMERIC(5, 1) NOT NULL,
    precio NUMERIC(10, 2) NOT NULL CHECK (precio >= 0), activo BOOLEAN NOT NULL DEFAULT TRUE,
    CHECK (km_max > km_min)
);
CREATE TABLE IF NOT EXISTS cupones (
    id SERIAL PRIMARY KEY, codigo VARCHAR(30) NOT NULL UNIQUE,
    porcentaje SMALLINT NOT NULL CHECK (porcentaje BETWEEN 1 AND 100), activo BOOLEAN NOT NULL DEFAULT TRUE
);

-- pedidos
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS email_cliente  VARCHAR(150);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS tipo_entrega   VARCHAR(10) NOT NULL DEFAULT 'DOMICILIO';
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS zona_envio_id  INTEGER REFERENCES zonas_envio (id) ON DELETE SET NULL;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS metodo_pago    VARCHAR(15) NOT NULL DEFAULT 'TARJETA';
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS subtotal       NUMERIC(10, 2);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS cupon_codigo   VARCHAR(30);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS cupon_porcentaje SMALLINT;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS descuento      NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS costo_envio    NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS actualizado_en TIMESTAMP NOT NULL DEFAULT now();
UPDATE pedidos SET subtotal = total WHERE subtotal IS NULL;     -- pedidos antiguos: sin envío ni descuento
ALTER TABLE pedidos ALTER COLUMN subtotal SET NOT NULL;

ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS ck_pedidos_tipo_entrega;
ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS ck_pedidos_metodo_pago;
ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS ck_pedidos_total;
ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS ck_pedidos_descuento;
ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS ck_pedidos_direccion;
ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS ck_pedidos_cupon;
ALTER TABLE pedidos ADD CONSTRAINT ck_pedidos_tipo_entrega CHECK (tipo_entrega IN ('DOMICILIO', 'RECOGER'));
ALTER TABLE pedidos ADD CONSTRAINT ck_pedidos_metodo_pago CHECK (metodo_pago IN ('TARJETA', 'PSE', 'NEQUI', 'DAVIPLATA', 'EFECTIVO'));
ALTER TABLE pedidos ADD CONSTRAINT ck_pedidos_total CHECK (total = subtotal - descuento + costo_envio);
ALTER TABLE pedidos ADD CONSTRAINT ck_pedidos_descuento CHECK (descuento <= subtotal);
ALTER TABLE pedidos ADD CONSTRAINT ck_pedidos_direccion CHECK (tipo_entrega = 'RECOGER' OR direccion_envio IS NOT NULL);
UPDATE pedidos SET cupon_codigo = NULL WHERE cupon_porcentaje IS NULL;
ALTER TABLE pedidos ADD CONSTRAINT ck_pedidos_cupon CHECK ((cupon_codigo IS NULL) = (cupon_porcentaje IS NULL));

-- detalle_pedido: nombres históricos
ALTER TABLE detalle_pedido ADD COLUMN IF NOT EXISTS nombre_producto_historico VARCHAR(100);
ALTER TABLE detalle_pedido ADD COLUMN IF NOT EXISTS nombre_variante_historico VARCHAR(50);
UPDATE detalle_pedido d SET nombre_producto_historico = p.nombre FROM productos p WHERE p.id = d.producto_id AND d.nombre_producto_historico IS NULL;
UPDATE detalle_pedido d SET nombre_variante_historico = v.nombre_variante FROM variantes_producto v WHERE v.id = d.variante_id AND d.nombre_variante_historico IS NULL;
ALTER TABLE detalle_pedido ALTER COLUMN nombre_producto_historico SET NOT NULL;
ALTER TABLE detalle_pedido ALTER COLUMN nombre_variante_historico SET NOT NULL;
ALTER TABLE detalle_pedido DROP CONSTRAINT IF EXISTS uq_detalle_pedido_variante;
ALTER TABLE detalle_pedido ADD CONSTRAINT uq_detalle_pedido_variante UNIQUE (pedido_id, variante_id);

CREATE INDEX IF NOT EXISTS idx_categorias_orden ON categorias (orden, nombre);
CREATE INDEX IF NOT EXISTS idx_variantes_producto ON variantes_producto (producto_id);
CREATE INDEX IF NOT EXISTS idx_detalle_variante ON detalle_pedido (variante_id);

COMMIT;
