# T4-05 · Correcciones de catálogo, detalle de producto y carrito (Luis)

**Entrada que faltaba:** los resultados de CP-01 y CP-03 no llegaron al frontend. Estas correcciones salen de una revisión propia del código y del navegador (modo demo, 375/768/1280 px). Si CP-01/CP-03 reportaron otras incidencias, pásenlas y se corrigen en un segundo commit.

| # | Incidencia encontrada | Dónde | Corrección | Prueba |
|---|---|---|---|---|
| 1 | Si el archivo de imagen no existe (p. ej. `pizza-7.jpg` de la Hawaiana) se veía el icono de imagen rota en el menú, el detalle, el carrito y el panel | `TarjetaPizza.jsx` (`ImagenPizza`), `CartDrawer.jsx`, `ProductosAdmin.jsx` | `onError` cambia a `/img/pizza-0.jpg` una sola vez (sin bucle) | `TarjetaPizza.test.jsx` |
| 2 | En el carrito el precio y «Retirar» iban pegados; «Retirar» era difícil de pulsar | `responsive.css` | Separación y área táctil mayor | revisión visual |
| 3 | Los filtros de categoría no indicaban cuál estaba activo a un lector de pantalla | `Menu.jsx` | `aria-pressed` | `Menu.test.jsx` |
| 4 | Botones «Iniciar sesión / Registrarse» partían el texto en dos líneas en móvil y medían 10 px | `responsive.css` | Una línea, 12 px | revisión visual |
| 5 | Textos de apoyo de 9–10 px (pie de página, etiquetas de pago/entrega, contador de categorías) | `responsive.css` | Mínimo 12 px; pie de página con contraste `#9B9997` | revisión visual |

## No se cambió (decisión pendiente del PO)
- **El carrito vive en memoria:** al recargar la página se vacía. Es lo que pedía T2-05; guardarlo en el navegador sería un cambio de alcance.
- **Los cupones** siguen siendo una simulación del frontend (`VITE_CUPONES`): el backend aún no los valida.
