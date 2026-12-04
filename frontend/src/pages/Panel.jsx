import { useAuth } from "../context/AuthContext.jsx";
import { nombreRol } from "../lib/sesion.js";

/** Marcador del panel interno (empleados y administradores). Los tableros llegan en el Sprint 3. */
export default function Panel() {
  const { usuario } = useAuth();
  return (
    <section className="section-wrap page-shell">
      <div className="section-heading">
        <div><p className="eyebrow">PANEL INTERNO</p><h2>Hola, {usuario.nombre.split(" ")[0]}.</h2></div>
        <p>Accediste como {nombreRol(usuario.rol).toLowerCase()}. Los tableros de pedidos y catálogo llegan en el Sprint 3.</p>
      </div>
      <div className="empty-state-card stats-empty">
        <div className="empty-symbol">S3</div>
        <h3>Tu panel está en camino</h3>
        <p>La gestión de pedidos (HU-07) y del catálogo (HU-06) se activa en el siguiente sprint.</p>
      </div>
    </section>
  );
}
