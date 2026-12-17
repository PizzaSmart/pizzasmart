import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import CuentaModal from "../components/CuentaModal.jsx";
import { nombreRol } from "../lib/sesion.js";
import PedidosAdmin from "./panel/PedidosAdmin.jsx";
import ProductosAdmin from "./panel/ProductosAdmin.jsx";
import "./Panel.css";

/** Pestañas que se registran solas (T4-30): cada archivo de `pages/panel/` que exporte
 *  `pestana = { ruta, etiqueta, orden }` y un componente por defecto aparece aquí, solo para ADMIN.
 *  Así cada tarea del Sprint 4 (envío, categorías, cupones, usuarios, estadísticas) se sube sin tocar este archivo. */
const modulos = import.meta.glob(["./panel/*.jsx", "!./panel/*.test.jsx"], { eager: true });
export const PESTANAS_ADMIN = Object.values(modulos)
  .filter((m) => m.pestana && m.default)
  .map((m) => ({ ...m.pestana, Componente: m.default }))
  .sort((a, b) => (a.orden ?? 100) - (b.orden ?? 100));

/** Menú lateral del mockup (T4-03/T4-04): orden, nombre y sigla de cada sección. Una sección nueva que no esté
 *  aquí aparece al final con su propia etiqueta, así que subir una tarea nueva nunca rompe el menú. */
const MENU = {
  pedidos: { etiqueta: "Pedidos", sigla: "PE", orden: 10 },
  productos: { etiqueta: "Productos y variantes", sigla: "PR", orden: 20 },
  categorias: { etiqueta: "Categorías", sigla: "CA", orden: 30 },
  envio: { etiqueta: "Costo de envío", sigla: "CO", orden: 40 },
  local: { etiqueta: "Local", sigla: "LO", orden: 45 },
  cupones: { etiqueta: "Cupones", sigla: "CU", orden: 50 },
  estadisticas: { etiqueta: "Estadísticas", sigla: "ES", orden: 60 },
  usuarios: { etiqueta: "Usuarios y roles", sigla: "US", orden: 70 },
};
const sigla = (texto) => texto.normalize("NFD").replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase();

/** Elementos del menú según el rol: el empleado solo ve «Pedidos»; el administrador ve todo. */
export function opcionesMenu(esAdmin) {
  const items = [{ ruta: "pedidos", ...MENU.pedidos }];
  if (esAdmin) {
    items.push({ ruta: "productos", ...MENU.productos });
    for (const p of PESTANAS_ADMIN) items.push({ ruta: p.ruta, etiqueta: MENU[p.ruta]?.etiqueta ?? p.etiqueta, sigla: MENU[p.ruta]?.sigla ?? sigla(p.etiqueta), orden: MENU[p.ruta]?.orden ?? 100 + (p.orden ?? 0) });
  }
  return items.sort((a, b) => a.orden - b.orden);
}

/** Panel interno. Pedidos: EMPLEADO y ADMIN (HU-07). Todo lo demás: solo ADMIN.
 *  Diseño del mockup: menú lateral con la marca, las secciones, la persona que entró y «Cerrar sesión». */
export default function Panel() {
  const { usuario, cerrarSesion } = useAuth();
  const [cuentaAbierta, setCuentaAbierta] = useState(false);
  const esAdmin = usuario.rol === "ADMIN";
  const iniciales = usuario.nombre.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  // El panel ocupa toda la pantalla: mientras está abierto se oculta la cabecera y el pie de la tienda.
  useEffect(() => { document.body.classList.add("en-panel"); return () => document.body.classList.remove("en-panel"); }, []);
  return (
    <div className="panel-layout">
      <aside className="panel-side">
        <Link className="brand panel-brand" to="/" aria-label="PizzaSmart, ir a la tienda">PIZZA<span>SMART</span></Link>
        <nav className="panel-nav" aria-label="Secciones del panel">
          <p className="panel-grupo">{esAdmin ? "Administración" : "Operación"}</p>
          {opcionesMenu(esAdmin).map((o) => (
            <NavLink key={o.ruta} to={`/panel/${o.ruta}`} className="panel-enlace"><i aria-hidden="true">{o.sigla}</i><span>{o.etiqueta}</span></NavLink>
          ))}
        </nav>
        <div className="panel-persona">
          <button type="button" className="panel-usuario" onClick={() => setCuentaAbierta(true)} aria-label="Mi cuenta: ver perfil, cambiar contraseña o correo" title="Mi cuenta"><b aria-hidden="true">{iniciales}</b><span><strong>{usuario.nombre}</strong><small>{nombreRol(usuario.rol)}</small></span><i className="panel-pista" aria-hidden="true">›</i></button>
          <button type="button" className="panel-salir" onClick={cerrarSesion}>Cerrar sesión</button>
        </div>
      </aside>
      <section className="section-wrap panel-shell panel-main">
        <Routes>
          <Route index element={<Navigate to="pedidos" replace />} />
          <Route path="pedidos" element={<PedidosAdmin />} />
          <Route path="productos" element={esAdmin ? <ProductosAdmin /> : <Navigate to="/panel/pedidos" replace />} />
          {PESTANAS_ADMIN.map(({ ruta, Componente }) => (
            <Route key={ruta} path={ruta} element={esAdmin ? <Componente /> : <Navigate to="/panel/pedidos" replace />} />
          ))}
          <Route path="*" element={<Navigate to="/panel/pedidos" replace />} />
        </Routes>
      </section>
    {cuentaAbierta && <CuentaModal onCerrar={() => setCuentaAbierta(false)} />}
    </div>
  );
}
