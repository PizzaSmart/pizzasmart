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

  if (!roles.includes(usuario.rol))
    return (
      <section className="section-wrap page-shell">
        <div className="empty-state-card stats-empty">
          <div className="empty-symbol">403</div>
          <h3>No tienes permiso para ver esta página</h3>
          <p>Tu cuenta no tiene el rol necesario para acceder aquí. Si crees que es un error, avisa al administrador.</p>
          <button onClick={() => ir("/")}>Volver al inicio</button>
        </div>
      </section>
    );

  return children;
}
