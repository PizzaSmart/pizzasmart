# Guía de animaciones de la página de Inicio (T4-18)

**Responsable:** Jaime Sajonero (UX) · **Revisión:** PO1 o PO2 · **Se implementa en:** T4-20 y T4-21

Principio: las animaciones acompañan, no distraen. Son 4, todas con CSS o con un cálculo muy ligero en el scroll, y todas respetan el movimiento reducido del sistema (cada una indica cómo).

| # | Animación | Disparador | Duración | Curva (easing) | Movimiento reducido |
|---|-----------|-----------|----------|----------------|---------------------|
| 1 | **Entrada del hero**: los textos suben 18 px y aparecen en cascada (0,08 s entre uno y otro) | Al cargar la página | 0,7 s | `cubic-bezier(.22,.61,.36,1)` | Sin animación: todo visible desde el inicio |
| 2 | **Brillo de los bloques**: en **Inicio y Menú** cada bloque (textos y foto del hero, «Así de fácil», pasos, títulos y tarjetas de pizza) entra oscuro (12 % de brillo) y se aclara al acercarse al centro de la pantalla; al alejarse vuelve a oscurecerse | Al hacer scroll (sigue al desplazamiento) | Continua | Lineal con suavizado (smoothstep) | **Se mantiene** (es solo un cambio de color, no hay movimiento) |
| 3 | **Aparición de secciones**: fundido y subida de 24 px; los 3 pasos de «Así de fácil» entran con 120 ms de diferencia | Cuando el elemento entra en pantalla (15 % visible), una sola vez | 0,6 s | `ease-out` | Solo fundido, sin desplazamiento |
| 4 | **Cinta «Masa madre · Horno de piedra…»**: desplazamiento horizontal continuo | Siempre activa, sola, sin botones | Ciclo de 50 s, lineal, infinito | Lineal | **Se mantiene en movimiento** (es lenta, decorativa y no parpadea); es la única excepción a la regla de movimiento reducido |

## Reglas
- El brillo solo cambia en bloques grandes (textos y foto del hero, «Así de fácil», pasos, títulos de categoría y tarjetas de pizza), nunca en la cabecera, el chat, el carrito ni los formularios.
- Solo se animan `opacity` y `transform` (no provocan saltos de diseño ni repintados costosos).
- El contenido nunca queda oculto si falla el JavaScript o el navegador no soporta `IntersectionObserver`.
- La cinta es decorativa: sus textos repetidos están ocultos a los lectores de pantalla (`aria-hidden`) y no tiene controles.
- Cualquier animación nueva debe agregarse a esta tabla con disparador, duración, curva y comportamiento con movimiento reducido.
- Máximo 5 animaciones en la página.

## Nota sobre la cinta
La cinta dejó de verse en equipos con las animaciones del sistema desactivadas (Windows: *Configuración > Accesibilidad > Efectos visuales > Efectos de animación*, o ahorro de batería). No es un error de código: el navegador aplica `prefers-reduced-motion`. La cinta ahora se ejecuta siempre de forma automática, aunque el sistema tenga el movimiento reducido; la entrada del hero (1) se apaga y las secciones (3) aparecen solo con fundido, sin desplazamiento.
