import { useEffect } from "react";

/**
 * Animaciones de scroll de la página de Inicio (T4-21, guía T4-18):
 *  - los elementos con data-aparece entran con fundido y desplazamiento al verse.
 * Con movimiento reducido es solo un fundido, sin desplazamiento (ver CSS).
 * Sin IntersectionObserver el contenido queda visible.
 * (El brillo de cada sección con el scroll: components/SeccionesOscurecen.jsx.)
 */
export default function useAnimacionesInicio() {
  useEffect(() => {
    let observador;
    const objetivos = Array.from(document.querySelectorAll("[data-aparece]"));
    if (typeof IntersectionObserver === "function") {
      observador = new IntersectionObserver((entradas) => {
        entradas.forEach((e) => {
          if (e.isIntersecting) { e.target.classList.add("aparece-ok"); observador.unobserve(e.target); }
        });
      }, { threshold: 0.15 });
      objetivos.forEach((el) => { el.classList.add("aparece-pre"); observador.observe(el); });
    }

    return () => {
      if (observador) observador.disconnect();
      objetivos.forEach((el) => el.classList.remove("aparece-pre", "aparece-ok"));
    };
  }, []);
}
