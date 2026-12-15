SET client_encoding = 'UTF8';

-- =====================================================================
-- PizzaSmart · Esquema PostgreSQL · versión Sprint 2 (T2-09, T2-22)
-- 10 tablas con PK/FK, restricciones CHECK e índices.
-- Los usuarios NO se crean aquí: los crea el backend con `python -m scripts.crear_usuarios --demo`.
--
-- Es para una base NUEVA y es idempotente (IF NOT EXISTS).
-- Si ya tienes la base del Sprint 1, ejecuta antes database/migracion_sprint2.sql
--
--   psql "$DATABASE_URL" -f database/esquema.sql
--   psql "$DATABASE_URL" -f database/datos_demo.sql
--
-- IMPORTANTE: los archivos .sql están guardados en UTF-8 (sin BOM).
-- En Windows, antes de ejecutar psql:   chcp 65001   y   set PGCLIENTENCODING=UTF8
-- o ejecuta con:  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/esquema.sql
--
-- Decisiones (alineadas con el mockup V4):
--   * rol: CLIENTE, EMPLEADO, ADMIN (igual que el contrato del frontend ya probado).
--   * Tamaños del mockup: Personal (25 cm), Mediana (33 cm, precio base) y Familiar (40 cm).
--   * precio_adicional puede ser negativo (Personal resta respecto de la Mediana).
--   * productos.disponible: activo = en el catálogo; disponible = se puede pedir hoy.
--   * cantidad entre 1 y 10 por pizza y tamaño (límite del carrito).
--   * Estados de pedido: PENDIENTE -> EN_PREPARACION -> ENTREGADO.
--   * El pedido guarda precios, nombres, envío, cupón (código y %) y descuento HISTÓRICOS: si el
--     catálogo cambia después, el comprobante no se altera.
--   * pedidos.total = subtotal - descuento + costo_envio (lo exige un CHECK).
--   * No se borran categorías con productos ni productos/variantes con pedidos
--     (RESTRICT); lo normal es desactivar (activo = FALSE).
-- =====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS usuarios (
    id            SERIAL PRIMARY KEY,
    nombre        VARCHAR(100) NOT NULL,
    email         VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,          -- scrypt$N$r$p$sal$hash (nunca la clave en claro)
    rol           VARCHAR(30)  NOT NULL
                  CHECK (rol IN ('CLIENTE', 'EMPLEADO', 'ADMIN')),
    activo        BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en     TIMESTAMP    NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categorias (
    id          SERIAL PRIMARY KEY,
    nombre      VARCHAR(100) NOT NULL UNIQUE,
    descripcion TEXT,
    orden       SMALLINT NOT NULL DEFAULT 0,       -- orden de aparición en el menú
    activo      BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS ingredientes (
    id             SERIAL PRIMARY KEY,
    nombre         VARCHAR(100) NOT NULL UNIQUE,
    es_vegetariano BOOLEAN NOT NULL DEFAULT FALSE,
    calorias_aprox INTEGER CHECK (calorias_aprox IS NULL OR calorias_aprox >= 0)
);

CREATE TABLE IF NOT EXISTS productos (
    id           SERIAL PRIMARY KEY,
    categoria_id INTEGER NOT NULL REFERENCES categorias (id) ON DELETE RESTRICT,
    nombre       VARCHAR(100) NOT NULL,
    descripcion  TEXT,
    precio_base  NUMERIC(10, 2) NOT NULL CHECK (precio_base >= 0),   -- precio de la Mediana
    imagen_url   TEXT,
    activo       BOOLEAN NOT NULL DEFAULT TRUE,
    disponible   BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS productos_ingredientes (
    producto_id    INTEGER NOT NULL REFERENCES productos (id) ON DELETE CASCADE,
    ingrediente_id INTEGER NOT NULL REFERENCES ingredientes (id) ON DELETE RESTRICT,
    PRIMARY KEY (producto_id, ingrediente_id)
);

CREATE TABLE IF NOT EXISTS variantes_producto (
    id               SERIAL PRIMARY KEY,
    producto_id      INTEGER NOT NULL REFERENCES productos (id) ON DELETE CASCADE,
    nombre_variante  VARCHAR(50) NOT NULL,
    diametro_cm      SMALLINT CHECK (diametro_cm IS NULL OR diametro_cm > 0),
    precio_adicional NUMERIC(10, 2) NOT NULL DEFAULT 0,
    activo           BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (producto_id, nombre_variante)
);

-- Tarifas de domicilio por distancia (mockup: 4 zonas)
CREATE TABLE IF NOT EXISTS zonas_envio (
    id      SERIAL PRIMARY KEY,
    nombre  VARCHAR(60) NOT NULL UNIQUE,
    km_min  NUMERIC(5, 1) NOT NULL CHECK (km_min >= 0),
    km_max  NUMERIC(5, 1) NOT NULL,
    precio  NUMERIC(10, 2) NOT NULL CHECK (precio >= 0),
    activo  BOOLEAN NOT NULL DEFAULT TRUE,
    CHECK (km_max > km_min)
);

CREATE TABLE IF NOT EXISTS cupones (
    id         SERIAL PRIMARY KEY,
    codigo     VARCHAR(30) NOT NULL UNIQUE,         -- se guarda en MAYÚSCULAS
    porcentaje SMALLINT NOT NULL CHECK (porcentaje BETWEEN 1 AND 100),
    activo     BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS pedidos (
    id               SERIAL PRIMARY KEY,            -- se muestra como PS-<id>
    usuario_id       INTEGER REFERENCES usuarios (id) ON DELETE SET NULL,
    nombre_cliente   VARCHAR(100) NOT NULL,
    email_cliente    VARCHAR(150),
    telefono_cliente VARCHAR(30),
    tipo_entrega     VARCHAR(10) NOT NULL DEFAULT 'DOMICILIO'
                     CHECK (tipo_entrega IN ('DOMICILIO', 'RECOGER')),
    direccion_envio  TEXT,
    zona_envio_id    INTEGER REFERENCES zonas_envio (id) ON DELETE SET NULL,
    metodo_pago      VARCHAR(15) NOT NULL DEFAULT 'TARJETA'
                     CHECK (metodo_pago IN ('TARJETA', 'PSE', 'NEQUI', 'DAVIPLATA', 'EFECTIVO')),
    estado           VARCHAR(30) NOT NULL DEFAULT 'PENDIENTE'
                     CHECK (estado IN ('PENDIENTE', 'EN_PREPARACION', 'ENTREGADO')),
    subtotal         NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0),
    cupon_codigo     VARCHAR(30),
    cupon_porcentaje SMALLINT CHECK (cupon_porcentaje IS NULL OR cupon_porcentaje BETWEEN 1 AND 100),  -- histórico
    descuento        NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (descuento >= 0),
    costo_envio      NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (costo_envio >= 0),
    total            NUMERIC(10, 2) NOT NULL CHECK (total >= 0),
    creado_en        TIMESTAMP NOT NULL DEFAULT now(),
    actualizado_en   TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT ck_pedidos_total CHECK (total = subtotal - descuento + costo_envio),
    CONSTRAINT ck_pedidos_descuento CHECK (descuento <= subtotal),
    CONSTRAINT ck_pedidos_cupon CHECK ((cupon_codigo IS NULL) = (cupon_porcentaje IS NULL)),
    CONSTRAINT ck_pedidos_direccion CHECK (tipo_entrega = 'RECOGER' OR direccion_envio IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS detalle_pedido (
    id                        SERIAL PRIMARY KEY,
    pedido_id                 INTEGER NOT NULL REFERENCES pedidos (id) ON DELETE CASCADE,
    producto_id               INTEGER NOT NULL REFERENCES productos (id) ON DELETE RESTRICT,
    variante_id               INTEGER NOT NULL REFERENCES variantes_producto (id) ON DELETE RESTRICT,
    nombre_producto_historico VARCHAR(100) NOT NULL,   -- copia histórica
    nombre_variante_historico VARCHAR(50)  NOT NULL,   -- copia histórica
    cantidad                  INTEGER NOT NULL CHECK (cantidad BETWEEN 1 AND 10),
    precio_unitario_historico NUMERIC(10, 2) NOT NULL CHECK (precio_unitario_historico >= 0),
    UNIQUE (pedido_id, variante_id)                    -- una línea por pizza y tamaño
);

-- Índices (las PK y los UNIQUE ya crean los suyos)
CREATE INDEX IF NOT EXISTS idx_categorias_orden ON categorias (orden, nombre);
CREATE INDEX IF NOT EXISTS idx_productos_categoria_activo ON productos (categoria_id, activo);
CREATE INDEX IF NOT EXISTS idx_prod_ingredientes_ingrediente ON productos_ingredientes (ingrediente_id);
CREATE INDEX IF NOT EXISTS idx_variantes_producto ON variantes_producto (producto_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_usuario ON pedidos (usuario_id, creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_pedidos_estado_fecha ON pedidos (estado, creado_en);
CREATE INDEX IF NOT EXISTS idx_detalle_pedido ON detalle_pedido (pedido_id);
CREATE INDEX IF NOT EXISTS idx_detalle_producto ON detalle_pedido (producto_id);
CREATE INDEX IF NOT EXISTS idx_detalle_variante ON detalle_pedido (variante_id);

-- ---------------------------------------------------------------------
-- T3-10 · Reglas del catálogo que también garantiza la BD (no solo la API)
--   * Nombres sin repetir aunque cambien las mayúsculas: productos,
--     ingredientes y variantes dentro de su producto.
--   * El precio final de cada variante (precio_base + precio_adicional) es
--     mayor que cero. Se comprueba al CONFIRMAR la transacción (DEFERRABLE
--     INITIALLY DEFERRED): un guardado que cambia el precio base y las
--     variantes a la vez se valida con el resultado final, no a medias.
-- ---------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS ux_productos_nombre ON productos (lower(nombre));
CREATE UNIQUE INDEX IF NOT EXISTS ux_ingredientes_nombre ON ingredientes (lower(nombre));
CREATE UNIQUE INDEX IF NOT EXISTS ux_variantes_nombre ON variantes_producto (producto_id, lower(nombre_variante));

CREATE OR REPLACE FUNCTION verificar_precio_final_variantes() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    pid  INTEGER;
    mala RECORD;
BEGIN
    IF TG_TABLE_NAME = 'productos' THEN
        pid := NEW.id;
    ELSE
        pid := NEW.producto_id;
    END IF;
    -- Se lee el estado ACTUAL (al confirmar), no el de la fila que disparó el trigger.
    SELECT v.nombre_variante, p.precio_base + v.precio_adicional AS precio
      INTO mala
      FROM variantes_producto v
      JOIN productos p ON p.id = v.producto_id
     WHERE v.producto_id = pid
       AND p.precio_base + v.precio_adicional <= 0
     LIMIT 1;
    IF FOUND THEN
        RAISE EXCEPTION 'El precio de la variante «%» debe ser mayor que cero (quedaría en %).',
                        mala.nombre_variante, mala.precio
              USING ERRCODE = 'check_violation', CONSTRAINT = 'ck_variantes_precio_final';
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS tg_variantes_precio_final ON variantes_producto;
CREATE CONSTRAINT TRIGGER tg_variantes_precio_final
    AFTER INSERT OR UPDATE OF precio_adicional, producto_id ON variantes_producto
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION verificar_precio_final_variantes();

DROP TRIGGER IF EXISTS tg_productos_precio_final ON productos;
CREATE CONSTRAINT TRIGGER tg_productos_precio_final
    AFTER UPDATE OF precio_base ON productos
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION verificar_precio_final_variantes();

-- ---------------------------------------------------------------------
-- T4-09 · Integridad entre producto y variante en cada línea de pedido
--   La línea guarda producto_id Y variante_id. La FK compuesta obliga a que esa variante
--   pertenezca a ESE producto: ya no basta con que el backend lo valide.
--   (Idéntico a database/migraciones/T4-09_integridad_pedidos.sql, para que una base nueva
--   y una base migrada queden iguales. Es idempotente.)
-- ---------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conname = 'uq_variantes_producto_id' AND conrelid = 'variantes_producto'::regclass) THEN
        ALTER TABLE variantes_producto ADD CONSTRAINT uq_variantes_producto_id UNIQUE (producto_id, id);
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conname = 'fk_detalle_producto_variante' AND conrelid = 'detalle_pedido'::regclass) THEN
        ALTER TABLE detalle_pedido ADD CONSTRAINT fk_detalle_producto_variante
            FOREIGN KEY (producto_id, variante_id) REFERENCES variantes_producto (producto_id, id) ON DELETE RESTRICT;
    END IF;
END $$;

-- El backend guarda y busca el correo en minúsculas; la BD lo exige para que no existan dos cuentas
-- que solo difieran en mayúsculas. Si ya hay correos con mayúsculas se pasan a minúsculas primero
-- (si dos cuentas chocaran por eso, el UPDATE falla y hay que resolverlo a mano).
UPDATE usuarios SET email = lower(email) WHERE email <> lower(email);
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conname = 'ck_usuarios_email_minusculas' AND conrelid = 'usuarios'::regclass) THEN
        ALTER TABLE usuarios ADD CONSTRAINT ck_usuarios_email_minusculas CHECK (email = lower(email));
    END IF;
END $$;

COMMIT;
