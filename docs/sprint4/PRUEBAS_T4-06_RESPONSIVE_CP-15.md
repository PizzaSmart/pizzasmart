# T4-06 · Pruebas finales de responsive e integración (CP-15)

**Método:** Chromium emulado a 375 px (móvil), 768 px (tableta) y 1280 px (escritorio), en modo demo, con `docs/sprint4/revision_responsive.cjs` (se puede repetir: instrucciones dentro del script). Recorre las pantallas públicas, "Mis pedidos" (cliente), el tablero (empleado) y Pedidos, Productos y Más vendidas (administrador).
**Límite:** es emulación, no un celular real; no incluye lectores de pantalla ni usuarios. Falta una pasada manual en un teléfono físico antes de la demo.

## Resultado (24 combinaciones vista × pantalla)
- **Desborde horizontal: 0 px en todas.** **Errores de JavaScript: 0.**
- Texto menor de 11 px: de 9–53 elementos por pantalla antes de las correcciones a 0–6 (los restantes son etiquetas decorativas del inicio y del detalle).
- Controles menores de 32 px de alto: 3–4 por pantalla (antes 7–8), todos enlaces de texto de la barra superior y el logotipo (21–23 px). Botones y enlaces del pie ya miden 32–44 px. Pendiente de diseño: agrandar el área táctil de esos enlaces de la barra.

| Vista | Rol | Pantalla | Desborde horizontal (px) | Controles < 32 px de alto | Textos < 11 px | Errores JS |
|---|---|---|---|---|---|---|
| móvil 375 | visitante | / | 0 | 4 | 6 | 0 |
| móvil 375 | visitante | /menu | 0 | 3 | 0 | 0 |
| móvil 375 | visitante | /pizza/4 | 0 | 4 | 6 | 0 |
| móvil 375 | Cliente | /mis-pedidos | 0 | 4 | 1 | 0 |
| móvil 375 | Empleado | /panel/pedidos | 0 | 4 | 0 | 0 |
| móvil 375 | Administrador | /panel/pedidos | 0 | 4 | 0 | 0 |
| móvil 375 | Administrador | /panel/productos | 0 | 4 | 0 | 0 |
| móvil 375 | Administrador | /panel/ventas | 0 | 4 | 0 | 0 |
| tableta 768 | visitante | / | 0 | 4 | 6 | 0 |
| tableta 768 | visitante | /menu | 0 | 3 | 0 | 0 |
| tableta 768 | visitante | /pizza/4 | 0 | 4 | 6 | 0 |
| tableta 768 | Cliente | /mis-pedidos | 0 | 4 | 2 | 0 |
| tableta 768 | Empleado | /panel/pedidos | 0 | 4 | 1 | 0 |
| tableta 768 | Administrador | /panel/pedidos | 0 | 4 | 1 | 0 |
| tableta 768 | Administrador | /panel/productos | 0 | 4 | 1 | 0 |
| tableta 768 | Administrador | /panel/ventas | 0 | 4 | 1 | 0 |
| escritorio 1280 | visitante | / | 0 | 4 | 6 | 0 |
| escritorio 1280 | visitante | /menu | 0 | 3 | 0 | 0 |
| escritorio 1280 | visitante | /pizza/4 | 0 | 4 | 6 | 0 |
| escritorio 1280 | Cliente | /mis-pedidos | 0 | 4 | 2 | 0 |
| escritorio 1280 | Empleado | /panel/pedidos | 0 | 4 | 1 | 0 |
| escritorio 1280 | Administrador | /panel/pedidos | 0 | 4 | 1 | 0 |
| escritorio 1280 | Administrador | /panel/productos | 0 | 4 | 1 | 0 |
| escritorio 1280 | Administrador | /panel/ventas | 0 | 4 | 1 | 0 |

## Correcciones hechas durante la prueba
| Hallazgo | Corrección |
|---|---|
| La lista de productos del panel se cortaba en móvil (no se veían estado ni acciones) | Pasa a tarjetas apiladas con botones de 44 px (`ProductosAdmin.css`) |
| El nombre del usuario recortaba las pestañas del panel | Va en su propia línea en móvil (`responsive.css`) |
| Carrito, encabezado y pie de página con controles/ textos muy pequeños | Ver T4-05 (incidencias 2, 4 y 5) |

## Integración con backend real
Probada por el equipo el 7-dic: login por rol, pedido del cliente, tablero de empleado (409 incluido), productos admin y recomendaciones. **Sin probar:** el top 5 (T4-10 aún no existe) y la vista en un teléfono real.

> CP-15 no tiene historia asignada en la matriz de trazabilidad: PO1 debe aceptarlo como criterio de cierre del MVP (punto de atención del contrato).
