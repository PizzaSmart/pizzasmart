# Pruebas del frontend · Sprint 2

Automáticas: `cd frontend && npm test` (25 pruebas: carrito y límite, validación de checkout, zonas de envío, menú, login, pago, error 409, rutas protegidas).

Manuales (modo demostración: `npm run dev:demo`). Cuentas: `cliente@pizzasmart.co / Cliente123*`, `empleado@pizzasmart.co / Empleado123*`, `admin@pizzasmart.co / Admin123*`.

| CP | Pasos | Resultado esperado |
|----|-------|--------------------|
| CP-03 (HU-03) | Abrir una pizza → «Agregar» 11 veces | Cantidad 10 y aviso «Cantidad máxima…» |
| CP-03 | `+`, `−`, «Retirar» en el carrito | Subtotal y contador del header se actualizan; con 0 líneas aparece el estado vacío |
| CP-04 (HU-04) | Carrito con pizzas → «Ir al pago» → llenar datos → «Pagar ahora» | «¡Pedido recibido!» con comprobante y total |
| CP-04 | Dejar nombre vacío | Error «Escribe el nombre de quien recibe el pedido.» |
| CP-05 (HU-04) | En consola: `pizzasmartDemo.cambiarPrecio()` y pagar | Aviso «Los precios cambiaron» con antes → ahora; «Entendido» y pagar de nuevo funciona |
| CP-06 (HU-05) | Sin sesión: «Ir al pago» | Modal «Inicia sesión para pagar»; al entrar continúa al pago |
| CP-06 | Contraseña incorrecta | «No pudimos iniciar sesión» |
| CP-07 (HU-05) | Entrar como Empleado y abrir `/pedidos`; entrar como Cliente y abrir `/panel` | Mensaje 403 en ambos; sin sesión, invitación a iniciar sesión |
| — | «Demo: simular sesión vencida» en Mis pedidos | Modal «Sesión vencida» |
| Responsive | Ancho 390 px | Sin scroll horizontal; panel de carrito a ancho completo |

## Prueba contra el backend real (cuando T2-11, T2-12 y T2-13 estén en `develop`)
1. Levantar backend y base de datos (ver `backend/README.md`) con los datos demo.
2. En `frontend/.env`: `VITE_API_URL=http://localhost:8000/api/v1` y **sin** `VITE_MODO_DEMO` (o `VITE_MODO_DEMO=false`). Reiniciar `npm run dev`.
3. Repetir CP-03…CP-07 con cuentas reales de la base de datos. Además:

| Caso | Pasos | Resultado esperado |
|------|-------|--------------------|
| Domicilio y recoger | Pagar con «Domicilio» (cada distancia) y con «Recoger» | El `total` del comprobante coincide con el de la pantalla; recoger = envío gratis |
| Pizza agotada en el carrito | Con el carrito lleno, desactivar la pizza desde la base de datos y pagar | Aviso «Ya no está disponible: …», se retira del carrito y no queda atascado |
| Precio cambiado | Cambiar `precio_base` en la base de datos y pagar | 409: aviso «Los precios cambiaron» y, tras «Entendido», el pago funciona |
| Rol incorrecto | Entrar como empleado e intentar pagar | 403 «No tienes permiso» |
| Cupón (solo si activan `VITE_CUPONES=true`) | Aplicar un cupón válido y pagar | El pedido va con `cupon`; el total coincide (sin 409) |

> Los cupones del carrito usan una tabla local (`PIZZA10` y `PRIMERPEDIDO`, 10 %). Antes de activarlos, backend debe confirmar que esos códigos y porcentajes existen y coinciden.
