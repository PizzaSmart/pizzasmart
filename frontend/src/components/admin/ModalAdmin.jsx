import { useEffect, useId, useRef } from "react";

/** Ventana de formulario de las pestañas de administración (T4-30): Escape y clic fuera cierran (salvo si `ocupado`),
 *  el foco entra al primer campo y vuelve al botón que la abrió. Usa las clases del modal de productos. */
export default function ModalAdmin({ titulo, etiqueta, onCerrar, ocupado = false, children }) {
  const id = useId();
  const caja = useRef(null);
  const pulsoFondo = useRef(false); // el clic empezó en el fondo (no al seleccionar texto dentro del cuadro)
  useEffect(() => {
    const previo = document.activeElement;
    caja.current?.querySelector("input:not([type=checkbox]),select,textarea")?.focus();
    return () => previo?.focus?.();
  }, []);
  useEffect(() => {
    const f = (e) => e.key === "Escape" && !ocupado && onCerrar();
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, [ocupado, onCerrar]);
  return (
    <div className="login-overlay visible" onMouseDown={(e) => { pulsoFondo.current = e.target === e.currentTarget; }} onClick={(e) => { if (pulsoFondo.current && e.target === e.currentTarget && !ocupado) onCerrar(); pulsoFondo.current = false; }}>
      <div ref={caja} className="login-modal form-modal" role="dialog" aria-modal="true" aria-labelledby={id} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="login-close" onClick={onCerrar} disabled={ocupado} aria-label="Cerrar">×</button>
        {etiqueta && <p className="eyebrow">{etiqueta}</p>}
        <h2 id={id}>{titulo}</h2>
        {children}
      </div>
    </div>
  );
}
