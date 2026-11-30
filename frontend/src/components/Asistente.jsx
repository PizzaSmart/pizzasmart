import { useEffect } from "react";
import { IconoPizza } from "./Iconos.jsx";

/** El asistente de recomendaciones es del Sprint 3 (HU-09). Aquí solo está el botón flotante del mockup
 *  y un aviso, para que el diseño quede completo sin prometer una función que aún no existe. */
export default function Asistente({ abierto, onCerrar, onAbrir }) {
  useEffect(() => {
    if (!abierto) return undefined;
    const f = (e) => e.key === "Escape" && onCerrar();
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, [abierto, onCerrar]);

  return (
    <>
      {abierto && (
        <div className="login-overlay visible" onClick={onCerrar}>
          <div className="login-modal" role="dialog" aria-modal="true" aria-labelledby="asistente-titulo" onClick={(e) => e.stopPropagation()}>
            <button className="login-close" onClick={onCerrar} aria-label="Cerrar">×</button>
            <p className="eyebrow">ASISTENTE PIZZASMART</p>
            <h2 id="asistente-titulo">Muy pronto.</h2>
            <p>El asistente que recomienda pizzas según tus gustos, presupuesto y número de personas llega en el siguiente sprint. Mientras tanto, explora el menú.</p>
            <button className="login-submit" onClick={onCerrar}>Entendido</button>
          </div>
        </div>
      )}
      <button type="button" className={`assistant-fab ${abierto ? "active" : ""}`} onClick={abierto ? onCerrar : onAbrir}
        aria-label={abierto ? "Cerrar asistente PizzaSmart" : "Abrir asistente PizzaSmart"} aria-expanded={abierto}>
        <IconoPizza />
      </button>
    </>
  );
}
