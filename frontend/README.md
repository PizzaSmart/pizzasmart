# frontend

Cliente web de PizzaSmart: **React 18 + Vite**, con la hoja de estilos del **mockup V6** (`src/styles/pizzasmart.css`, sin Tailwind) y las fuentes DM Sans / Manrope autoalojadas.
Sprint 1: carta y detalle. **Sprint 2:** carrito, checkout, login/sesión, comprobante, inicio, cabecera y pie, menú por categoría y precio «Desde».

## Arrancar

```bash
npm install
cp .env.example .env     # Windows: copy .env.example .env
npm run dev              # http://localhost:5173  (backend en :8000)
npm run dev:demo         # sin backend: API simulada en el navegador con los datos del mockup
npm test                 # 28 pruebas (vitest)
npm run build            # genera dist/
```

Variables (`.env`): `VITE_API_URL` (por defecto `http://localhost:8000/api/v1`), `VITE_MODO_DEMO=true` (solo desarrollo). El campo de cupón del carrito siempre está visible: valida el código con la API, y el administrador los gestiona en Panel → Cupones.

**Modo demostración:** cuentas `cliente@pizzasmart.co / Cliente123*`, `empleado@… / Empleado123*`, `admin@… / Admin123*`. En la consola, `pizzasmartDemo.cambiarPrecio()` hace que el siguiente pago responda 409 para ver el aviso de cambio de precio.

## Rutas

| Ruta | Pantalla | Tarea |
|------|----------|-------|
| `/` | Inicio (hero, cinta, «Así de fácil») | T2-15 |
| `/menu` (`?categoria=ID`) | Menú agrupado por categoría, «Desde $», asistente (aviso) | T2-17, T2-18 |
| `/pizza/:id` | Detalle, tamaño y «Agregar al carrito» | T2-05 |
| `/pedidos`, `/pedidos/:id` | Mis pedidos y seguimiento (solo `CLIENTE`) | T2-08 |
| `/panel` | Marcador del panel interno (`EMPLEADO`/`ADMIN`, llega en Sprint 3) | T2-07 |
| Panel lateral | Carrito → Pago → Pedido recibido (+ aviso de cambio de precio) | T2-05, T2-06, T2-08 |
| Modal | Iniciar sesión / Registrarse / Sesión vencida | T2-07 |

Cabecera y pie: `components/Header.jsx`, `Footer.jsx` (T2-16). El botón del asistente solo muestra un aviso: es del Sprint 3.

## Endpoints que consume

`GET /categorias`, `GET /productos`, `GET /categorias/{id}/productos`, `GET /productos/{id}` y, nuevos, `POST /auth/login`, `POST /auth/registro` y `POST /pedidos`. Detalle y errores esperados: [`docs/sprint2/CONTRATO_API_SPRINT2.md`](../docs/sprint2/CONTRATO_API_SPRINT2.md).

## Estructura

```
src/
  api/        cliente HTTP (token, 401/403/409), catalogo, auth, pedidos, demo (API simulada)
  context/    AuthContext (sesión, modal), CartContext (carrito y panel), Toast
  lib/        carrito.js (reglas, límite 10), checkout.js, envio.js, sesion.js, pedidosLocales.js, formato.js
  components/ Header, Footer, TarjetaPizza, CartDrawer, AuthModal, RutaProtegida, Estados, Asistente
  pages/      Inicio, Menu, DetallePizza, MisPedidos, Panel
  styles/     pizzasmart.css (mockup V6), fuentes.css, extras.css (estados nuevos)
```

## Seguridad y decisiones

- El token JWT va en `sessionStorage` (se borra al cerrar la pestaña). La protección de rutas es solo visual: el servidor valida rol y token.
- Los datos de tarjeta **no se envían** al backend (pasarela de demostración); solo `metodo_pago`.
- El servidor recalcula precios y total; el cliente envía `precio_unitario` y `total_esperado` para detectar cambios (409).

## Despliegue (T2-21)

Vercel/Netlify: carpeta raíz `frontend`, comando `npm run build`, salida `dist`, variable `VITE_API_URL=https://<backend>/api/v1`. `vercel.json` y `public/_redirects` ya reescriben todas las rutas a `index.html`. En el backend, agregar la URL del frontend a `CORS_ORIGENES`.
