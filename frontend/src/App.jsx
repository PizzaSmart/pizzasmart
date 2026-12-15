import { useEffect, useState } from "react";
import { Link, Outlet, Route, Routes, useLocation } from "react-router-dom";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import AuthModal from "./components/AuthModal.jsx";
import CartDrawer from "./components/CartDrawer.jsx";
import { useCart } from "./context/CartContext.jsx";
import Asistente from "./components/Asistente.jsx";
import RutaProtegida from "./components/RutaProtegida.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import AvisoSinRed from "./components/AvisoSinRed.jsx";
import Inicio from "./pages/Inicio.jsx";
import Menu from "./pages/Menu.jsx";
import DetallePizza from "./pages/DetallePizza.jsx";
import MisPedidos from "./pages/MisPedidos.jsx";
import Panel from "./pages/Panel.jsx";
import { Terminos, Privacidad } from "./pages/Legal.jsx";

function PaginaNoEncontrada() {
  return (
    <section className="section-wrap page-shell">
      <div className="empty-state-card stats-empty">
        <div className="empty-symbol">404</div>
        <h3>Esta página no existe</h3>
        <p>Revisa el enlace o vuelve a la carta.</p>
        <Link to="/menu"><button>Ir al menú</button></Link>
      </div>
    </section>
  );
}

function Estructura() {
  const { pathname } = useLocation();
  const [asistente, setAsistente] = useState(false);
  const { usaCarrito } = useCart(); // sin carrito para administrador y empleados
  useEffect(() => { window.scrollTo?.({ top: 0 }); }, [pathname]);
  return (
    <div className="site-shell">
      <AvisoSinRed />
      <Header />
      <main>
        <ErrorBoundary resetKey={pathname}><Outlet context={{ abrirAsistente: () => setAsistente(true) }} /></ErrorBoundary>
      </main>
      <Footer />
      {/* El asistente es para clientes: en el panel de administración no se muestra. */}
      {!pathname.startsWith("/panel") && <Asistente abierto={asistente} onAbrir={() => setAsistente(true)} onCerrar={() => setAsistente(false)} />}
      {usaCarrito && <CartDrawer />}
      <AuthModal />
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Estructura />}>
        <Route path="/" element={<Inicio />} />
        <Route path="/menu" element={<Menu />} />
        <Route path="/terminos" element={<Terminos />} />
        <Route path="/privacidad" element={<Privacidad />} />
        <Route path="/pizza/:id" element={<DetallePizza />} />
        <Route path="/pedidos" element={<RutaProtegida roles={["CLIENTE"]} titulo="ver tus pedidos"><MisPedidos /></RutaProtegida>} />
        <Route path="/pedidos/:id" element={<RutaProtegida roles={["CLIENTE"]} titulo="ver tus pedidos"><MisPedidos /></RutaProtegida>} />
        <Route path="/panel/*" element={<RutaProtegida roles={["EMPLEADO", "ADMIN"]} titulo="entrar al panel"><Panel /></RutaProtegida>} />
        <Route path="*" element={<PaginaNoEncontrada />} />
      </Route>
    </Routes>
  );
}
