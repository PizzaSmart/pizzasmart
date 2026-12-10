import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { esPersonal, nombreRol } from "../lib/sesion.js";
import { IconoCarrito } from "./Iconos.jsx";

/** Cabecera del mockup V6 (T2-16): marca, navegación, sesión y carrito con contador. */
export default function Header() {
  const { pathname } = useLocation();
  const { usuario, abrirLogin, abrirRegistro, cerrarSesion } = useAuth();
  const { unidades, abrir } = useCart();
  const [menuAbierto, setMenuAbierto] = useState(false);
  useEffect(() => setMenuAbierto(false), [pathname]);

  const actual = (ok) => (ok ? "current" : "");
  const iniciales = usuario?.nombre.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();

  return (
    <header className="topbar">
      <Link className="brand" to="/" aria-label="PizzaSmart, inicio">PIZZA<span>SMART</span></Link>
      <nav className={menuAbierto ? "nav-links open" : "nav-links"} aria-label="Principal">
        <Link to="/" className={actual(pathname === "/")}>Inicio</Link>
        <Link to="/menu" className={actual(pathname === "/menu" || pathname.startsWith("/pizza/"))}>Menú</Link>
        {usuario && !esPersonal(usuario.rol) && <Link to="/pedidos" className={actual(pathname.startsWith("/pedidos"))}>Mis pedidos</Link>}
        {usuario && esPersonal(usuario.rol) && <Link to="/panel" className={actual(pathname.startsWith("/panel"))}>Panel</Link>}
      </nav>
      <div className="header-actions">
        {usuario ? (
          <>
            <span className="user-chip"><b>{iniciales}</b>{nombreRol(usuario.rol)}</span>
            {/* En móvil los enlaces quedan dentro del menú: el personal necesita el panel a la vista. */}
            {esPersonal(usuario.rol) && <Link className="panel-link" to="/panel">Panel</Link>}
            <button className="login-button" onClick={cerrarSesion}>
              <span className="long">Cerrar sesión</span><span className="short">Salir</span>
            </button>
          </>
        ) : (
          <>
            <button className="login-button" onClick={() => abrirLogin()}>Iniciar sesión</button>
            <button className="register-button" onClick={abrirRegistro}>Registrarse</button>
          </>
        )}
        <button className="cart-button" onClick={abrir} aria-label={`Carrito, ${unidades} ${unidades === 1 ? "producto" : "productos"}`}>
          <IconoCarrito /><span>Carrito</span><b>{unidades}</b>
        </button>
      </div>
      <button className={menuAbierto ? "menu-toggle active" : "menu-toggle"} onClick={() => setMenuAbierto((v) => !v)}
        aria-label="Abrir menú" aria-expanded={menuAbierto}><i /><i /></button>
    </header>
  );
}
