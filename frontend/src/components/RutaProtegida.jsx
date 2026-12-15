import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

/** Protección visual de rutas (T2-07). Es solo experiencia de usuario: la seguridad real la aplica el
 *  backend con JWT y roles (T2-13). Sin sesión se invita a entrar; con otro rol se explica el 403. */
export default function RutaProtegida({ roles, titulo, children }) {
  const { usuario, abrirLogin } = useAuth();
  const ir = useNavigate();

  if (!usuario)
    return (
      <section className="section-wrap page-shell">
        <div className="empty-state-card stats-empty">
          <div className="empty-symbol">LO</div>
          <h3>Inicia sesión para {titulo}</h3>
          <p>Entra con tu cuenta para continuar. Si no tienes una, puedes registrarte en un minuto.</p>
          <button onClick={() => abrirLogin()}>Iniciar sesión</button>
        </div>
      </section>
    );

  if (!roles.includes(usuario.rol)) {
    // Cada rol tiene un sitio propio al que volver: no se le deja en un callejón sin salida.
    const personal = usuario.rol === "EMPLEADO" || usuario.rol === "ADMIN";
    const destino = personal ? { ruta: "/panel", texto: "Ir al panel" } : { ruta: "/pedidos", texto: "Ver mis pedidos" };
    return (
      <section className="section-wrap page-shell">
        <div className="empty-state-card stats-empty" role="alert">
          <div className="empty-symbol">403</div>
          <h3>No tienes permiso para ver esta página</h3>
          <p>Tu cuenta ({usuario.rol === "ADMIN" ? "administrador" : usuario.rol === "EMPLEADO" ? "empleado" : "cliente"}) no tiene el rol necesario para acceder aquí. Si crees que es un error, avisa al administrador.</p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
            <button className="button button-primary" onClick={() => ir(destino.ruta)}>{destino.texto}</button>
            <button className="button" style={{ border: "1px solid var(--line)", color: "#fff", background: "transparent" }} onClick={() => ir("/")}>Volver al inicio</button>
          </div>
        </div>
      </section>
    );
  }

  return children;
}
