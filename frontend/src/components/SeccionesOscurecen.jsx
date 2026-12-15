import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/** Elementos (textos, imagen, tarjetas) que se aclaran al llegar al centro de la pantalla y se oscurecen al irse (T4-21). */
export const BLOQUES_POR_RUTA = {
  "/": [".hero-copy", ".hero-visual", ".process-intro", ".steps article"],
  "/menu": [".section-heading", ".assistant-banner", ".category-title", ".pizza-card"],
};
export const BRILLO_MINIMO = 0.12;
const INICIO_DEGRADADO = 0.2; // fracción del recorrido en la que empieza a oscurecerse

/**
 * Brillo (BRILLO_MINIMO..1) de un bloque según su distancia al centro de la pantalla:
 * centrado = 1; entrando o saliendo = va bajando hasta BRILLO_MINIMO cuando ya casi no se ve.
 */
export function brilloDeBloque(arriba, alto, altoPantalla) {
  const distancia = Math.abs(arriba + alto / 2 - altoPantalla / 2);
  // Los bloques muy altos cuentan como máximo el 40 % de la pantalla para que también se noten.
  const norma = Math.min(distancia / (altoPantalla / 2 + Math.min(alto, altoPantalla * 0.4) / 2), 1);
  const t = Math.min(Math.max((norma - INICIO_DEGRADADO) / (1 - INICIO_DEGRADADO), 0), 1);
  const suave = t * t * (3 - 2 * t);
  return Number((1 - (1 - BRILLO_MINIMO) * suave).toFixed(3));
}

/**
 * Cada sección de Inicio y Menú entra oscura y se aclara a medida que llega al centro de la
 * pantalla; al alejarse vuelve a oscurecerse. Solo cambia el brillo (no hay movimiento), por eso
 * se mantiene con «movimiento reducido». Se monta desde el pie de página para no tocar App.jsx.
 */
export default function SeccionesOscurecen() {
  const { pathname } = useLocation();
  const selectores = BLOQUES_POR_RUTA[pathname];

  useEffect(() => {
    if (!selectores) return undefined;
    let cuadro = 0;
    const aplicar = () => {
      cuadro = 0;
      const alto = window.innerHeight || 800;
      document.querySelectorAll(selectores.join(",")).forEach((el) => {
        const r = el.getBoundingClientRect();
        const b = brilloDeBloque(r.top, r.height, alto);
        el.style.filter = b < 1 ? `brightness(${b})` : "";
      });
    };
    const pedir = () => { if (!cuadro) cuadro = window.requestAnimationFrame(aplicar); };
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    // El menú carga sus categorías después: se reaplica cuando cambia el contenido.
    const observador = typeof MutationObserver === "function" ? new MutationObserver(pedir) : null;
    observador?.observe(document.body, { childList: true, subtree: true });
    aplicar();
    return () => {
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", pedir);
      observador?.disconnect();
      if (cuadro) window.cancelAnimationFrame(cuadro);
      document.querySelectorAll(selectores.join(",")).forEach((el) => { el.style.filter = ""; });
    };
  }, [pathname, selectores]);

  return null;
}
