import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { esPersonal, nombreRol } from "../lib/sesion.js";
import CuentaModal from "./CuentaModal.jsx";
import { IconoCarrito } from "./Iconos.jsx";

/** Cabecera del mockup V4 (T2-16): marca, navegación, sesión y carrito con contador.
 *  El carrito no aparece para administrador ni empleados: ellos gestionan la pizzería desde el panel. */
export default function Header() {
  const { pathname } = useLocation();
  const { usuario, abrirLogin, abrirRegistro, cerrarSesion } = useAuth();
  const { unidades, abrir, usaCarrito } = useCart();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [cuentaAbierta, setCuentaAbierta] = useState(false);
  useEffect(() => setMenuAbierto(false), [pathname]);

  const actual = (ok) => (ok ? "current" : "");
  const iniciales = usuario?.nombre.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();

  return (
    <header className="topbar">
      <Link className="brand" to="/" aria-label="PizzaSmart, inicio">PIZZA<span>SMART</span></Link>
      <nav className={menuAbierto ? "nav-links open" : "nav-links"} aria-label="Principal">
        <Link to="/" className={actual(pathname === "/")}>Inicio</Link>
        {/* El empleado trabaja solo desde el panel: no necesita el menú de la tienda. */}
        {usuario?.rol !== "EMPLEADO" && <Link to="/menu" className={actual(pathname === "/menu" || pathname.startsWith("/pizza/"))}>Menú</Link>}
        {usuario && !esPersonal(usuario.rol) && <Link to="/pedidos" className={actual(pathname.startsWith("/pedidos"))}>Mis pedidos</Link>}
        {usuario && esPersonal(usuario.rol) && <Link to="/panel" className={actual(pathname.startsWith("/panel"))}>Panel</Link>}
        {/* En el celular el botón «Registrarse» de la cabecera se oculta por espacio: aquí queda a un toque (H-15). */}
        {!usuario && <button type="button" className="nav-register" onClick={abrirRegistro}>Registrarse</button>}
        {/* En el celular el nombre de la cabecera se oculta por espacio: «Mi cuenta» queda dentro del menú. */}
        {usuario && <button type="button" className="nav-cuenta" onClick={() => { setMenuAbierto(false); setCuentaAbierta(true); }}>Mi cuenta</button>}
      </nav>
      <div className="header-actions">
        {usuario ? (
          <>
            <button type="button" className="user-chip" onClick={() => setCuentaAbierta(true)} aria-label="Mi cuenta: cambiar contraseña o correo" title="Mi cuenta"><b>{iniciales}</b>{nombreRol(usuario.rol)}</button>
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
        {usaCarrito && (
        <button className="cart-button" onClick={abrir} aria-label={`Carrito, ${unidades} ${unidades === 1 ? "producto" : "productos"}`}>
          <IconoCarrito /><span>Carrito</span><b>{unidades}</b>
        </button>
        )}
      </div>
      <button className={menuAbierto ? "menu-toggle active" : "menu-toggle"} onClick={() => setMenuAbierto((v) => !v)}
        aria-label="Abrir menú" aria-expanded={menuAbierto}><i /><i /></button>
      {cuentaAbierta && usuario && <CuentaModal onCerrar={() => setCuentaAbierta(false)} />}
    </header>
  );
}
