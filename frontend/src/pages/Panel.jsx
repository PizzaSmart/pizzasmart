import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { nombreRol } from "../lib/sesion.js";
import MasVendidas from "./panel/MasVendidas.jsx";
import PedidosAdmin from "./panel/PedidosAdmin.jsx";
import ProductosAdmin from "./panel/ProductosAdmin.jsx";

/** Panel interno. Pedidos: EMPLEADO y ADMIN (HU-07). Productos: solo ADMIN (HU-06). */
export default function Panel() {
  const { usuario } = useAuth();
  const esAdmin = usuario.rol === "ADMIN";
  return (
    <section className="section-wrap page-shell panel-shell">
      <nav className="panel-tabs" aria-label="Secciones del panel">
        <NavLink to="/panel/pedidos">Pedidos</NavLink>
        {esAdmin && <NavLink to="/panel/productos">Productos</NavLink>}
        {esAdmin && <NavLink to="/panel/ventas">Más vendidas</NavLink>}
        <span className="panel-user">{usuario.nombre} · {nombreRol(usuario.rol)}</span>
      </nav>
      <Routes>
        <Route index element={<Navigate to="pedidos" replace />} />
        <Route path="pedidos" element={<PedidosAdmin />} />
        <Route path="productos" element={esAdmin ? <ProductosAdmin /> : <Navigate to="/panel/pedidos" replace />} />
        <Route path="ventas" element={esAdmin ? <MasVendidas /> : <Navigate to="/panel/pedidos" replace />} />
        <Route path="*" element={<Navigate to="/panel/pedidos" replace />} />
      </Routes>
    </section>
  );
}
