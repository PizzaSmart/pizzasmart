# Contrato frontend ↔ backend · Sprint 2 (CONFIRMADO por backend)

Lo que el frontend (T2-05…T2-08) envía y espera. Todos los errores usan `{"error": {"codigo", "mensaje", "detalles": []}}`. Cualquier cambio se ajusta aquí y en `frontend/src/api/`.

## 1. `POST /api/v1/auth/login` (T2-12/T2-13)
```json
// Petición
{ "email": "cliente@pizzasmart.co", "password": "Cliente123*" }
// 200
{ "access_token": "<JWT con exp>", "token_type": "bearer", "expires_in": 3600,
  "usuario": { "id": 1, "nombre": "Camila Rojas", "email": "cliente@pizzasmart.co", "rol": "CLIENTE" } }
```
- `rol` ∈ `CLIENTE` | `EMPLEADO` | `ADMIN`. `expires_in` se ignora (el front lee `exp` del JWT).
- Credenciales malas: `401` con el mismo mensaje para correo y clave.

## 2. `POST /api/v1/auth/registro`
`{ "nombre", "email", "password", "confirmar_password"? }` → crea un `CLIENTE` y devuelve lo mismo que el login. El front envía `nombre`, `email` y `password` (valida que ambas contraseñas coincidan antes de enviar).

## 3. `POST /api/v1/pedidos` (T2-11) · `Authorization: Bearer <JWT>` · solo `CLIENTE`
```json
{
  "nombre_cliente": "Camila Rojas",
  "telefono_cliente": "3005550198",
  "direccion_envio": "Calle 106 # 18A-32",        // "Recoger en local" si se recoge
  "tipo_entrega": "DOMICILIO",                    // o "RECOGER" (envío 0)
  "distancia_km": 5,                              // solo domicilio: cualquier distancia > 0 y hasta 15 km (el servidor calcula la zona)
  "metodo_pago": "Tarjeta",                       // informativo; nunca se envían datos de tarjeta
  "costo_envio": 7500,                            // lo que vio el cliente; debe ser una tarifa real (5.000 / 7.500 / 11.000 / 15.000)
  "total_esperado": 46400,                        // solo para comparar; no se usa para cobrar
  "items": [ { "producto_id": 1, "variante_id": 12, "cantidad": 1, "precio_unitario": 38900 } ]
}
```
El servidor recalcula todo y guarda el precio histórico por línea.

**201** `{ id, codigo: "PS-1001", estado: "PENDIENTE", subtotal, descuento, total, costo_envio, creado_en, nombre_cliente, items: [{ producto_id, variante_id, cantidad, precio_unitario_historico }] }` (el front muestra `codigo` y completa nombre/tamaño de cada línea con lo que tenía en el carrito).

| HTTP | `codigo` | Qué hace el frontend |
|------|----------|----------------------|
| 401 | — | Cierra la sesión y abre el login con «Sesión vencida» |
| 403 | — | «No tienes permiso para pagar» |
| 404 | `PRODUCTO_NO_DISPONIBLE` | «Una pizza ya no está disponible»: vuelve a consultar el catálogo y retira lo que no exista |
| 409 | `PRECIO_CAMBIADO` | **Aviso de cambio de precio:** actualiza precios del carrito (vuelve a pedir `GET /productos/{id}`; `detalles[]` trae `precio_anterior` y `precio_actual`), lista «antes → ahora» y pide confirmar. No se guardó nada. |
| 422 | `DATOS_INVALIDOS` | Muestra los `mensaje` de `detalles` (cantidad 1-10, nombre vacío, `costo_envio` que no es tarifa…) |
| 5xx / red | — | «No pudimos enviar tu pedido. Tu carrito sigue guardado.» |

## 4. Precio «Desde» (T2-18)
`GET /productos` y `GET /categorias/{id}/productos` devuelven `precio_desde` = `precio_base` + menor `precio_adicional` de variantes activas. Con los datos del mockup V4 (Personal = base − 10.000) Pamplona = **$ 28.900**. Si falta, el front muestra el precio base.

## 5. Cupones (opcional, no incluido)
El backend los soporta con `cupon` en el pedido y `POST /pedidos/cotizacion`. El front solo muestra el campo en modo demo (`VITE_CUPONES=true`); integrarlo sería una tarea aparte.

Zonas de envío (tabla `zonas_envio`; el límite superior es inclusivo): hasta 3 km = $5.000 · 3–6 km = $7.500 · 6–10 km = $11.000 · 10–15 km = $15.000. Más de 15 km → 422 «fuera de la zona de cobertura».

## 6. CORS
Al desplegar (T2-20), agregar la URL del frontend a `CORS_ORIGENES`.

## 7. Fuera de este sprint
El backend ya expone `GET /pedidos/mis` (pedidos del cliente de la sesión), pero el frontend todavía no lo consume: «Mis pedidos» sigue guardando en el navegador los comprobantes de los pedidos hechos desde él.
