# Respuesta de base de datos a backend (T2-09, T2-10, T2-22)

Gracias por el detalle. Decisiones y qué cambia en cada lado. **Mis archivos ya están ajustados**; no necesito que cambien su esquema, solo su código donde se indica.

## Decisiones
| Tema | Decisión | Quién cambia |
|---|---|---|
| Rol de administrador | **`ADMIN`** (opción A). CHECK: `CLIENTE`, `EMPLEADO`, `ADMIN`. | BD (hecho). Backend no cambia. |
| `zona_envio` (texto) | Pasa a **`zona_envio_id`** (FK a `zonas_envio.id`). | Backend |
| `email_cliente` | Existe en `pedidos`; insértenlo desde `usuarios.email`. | Backend |
| `distancia_km` | **No existe.** La zona ya define la tarifa. Quítenlo del INSERT. | Backend |
| `cupon_porcentaje` | **Existe** (histórico). Obligatorio si hay `cupon_codigo` y NULL si no hay (CHECK `ck_pedidos_cupon`). | Ninguno: ya lo insertan |
| Nombres de línea | **`nombre_producto_historico`** y **`nombre_variante_historico`** (como ya los usan). | BD (hecho) |
| `categorias.orden` | Existe; usen `ORDER BY orden, nombre`. | Backend |
| `variantes_producto.diametro_cm` | Existe (SMALLINT: 25, 33, 40). | Backend |
| Usuarios | Los crea **su** `crear_usuarios --demo`. `datos_demo.sql` ya no crea ni borra usuarios y falla si no existe `cliente@pizzasmart.co`. | Orden: esquema → crear_usuarios → datos_demo |
| Hash | Mantienen su scrypt (`scrypt$N$r$p$sal$hash`); `password_hash` es VARCHAR(255). | Ninguno |

## Definiciones que pidieron
- `pedidos.estado`: CHECK `PENDIENTE`, `EN_PREPARACION`, `ENTREGADO` (default `PENDIENTE`). `tipo_entrega`: `DOMICILIO`/`RECOGER`. `metodo_pago`: `TARJETA`, `PSE`, `NEQUI`, `DAVIPLATA`, `EFECTIVO`.
- `zonas_envio(id, nombre UNIQUE, km_min, km_max, precio, activo)`, 4 filas. `cupones(id, codigo UNIQUE en MAYÚSCULAS, porcentaje 1–100, activo)`, 2 filas.
- Columnas de `pedidos` a insertar: `usuario_id, nombre_cliente, email_cliente, telefono_cliente, tipo_entrega, direccion_envio, zona_envio_id, metodo_pago, estado, subtotal, cupon_codigo, cupon_porcentaje, descuento, costo_envio, total`.
- Columnas de `detalle_pedido`: `pedido_id, producto_id, variante_id, nombre_producto_historico, nombre_variante_historico, cantidad (1–10), precio_unitario_historico`. UNIQUE (pedido_id, variante_id).
- Reglas que la BD hace cumplir: `total = subtotal − descuento + costo_envio`; `descuento ≤ subtotal`; DOMICILIO exige `direccion_envio`.

## Pendiente
- **Casos de prueba de BD:** como las historias de usuario no coinciden con el mockup que sigue el equipo, el área de BD usa casos propios `BD-01` a `BD-14` en `database/pruebas/integridad_pedidos.sql` (totales, límites, llaves foráneas, rollback, entrega y cupón). Si el plan de pruebas oficial define otros ids, solo se renombran.
- Ejecutar los scripts contra PostgreSQL y guardar la salida como evidencia (T2-10 y T2-22).
