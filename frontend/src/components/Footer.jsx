import { useEffect, useState } from "react";
import { pedirJson } from "../api/cliente.js";
import { Link } from "react-router-dom";
import { Flecha } from "./Iconos.jsx";
import SeccionesOscurecen from "./SeccionesOscurecen.jsx";

const MAX_CORREO = 150; // el mismo tope que el servidor usa para los correos
const CORREO_VALIDO = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

/** «¿Quieres novedades?»: valida el correo y, al enviar, reemplaza el campo por un agradecimiento.
 *  Es una versión de demostración: el correo no se guarda en ningún servidor. */
function Novedades() {
  const [correo, setCorreo] = useState("");
  const [error, setError] = useState("");
  const [listo, setListo] = useState(false);

  const enviar = (e) => {
    e.preventDefault();
    const limpio = correo.trim();
    if (limpio.length > MAX_CORREO || !CORREO_VALIDO.test(limpio)) { setError("Escribe un correo válido, por ejemplo tu@email.com."); return; }
    setError(""); setCorreo(""); setListo(true);
  };

  if (listo) {
    return (
      <p className="newsletter-ok" role="status">
        ¡Gracias por suscribirte! <small>Versión de demostración: aún no enviamos correos.</small>
      </p>
    );
  }
  return (
    <form className="newsletter-form" onSubmit={enviar} noValidate>
      <div className="newsletter">
        <input type="email" maxLength={MAX_CORREO + 20} value={correo} onChange={(e) => { setCorreo(e.target.value); setError(""); }} placeholder="tu@email.com"
          aria-label="Correo electrónico" aria-invalid={Boolean(error)} aria-describedby={error ? "novedades-error" : undefined} autoComplete="email" />
        <button type="submit" aria-label="Suscribirme"><Flecha /></button>
      </div>
      {error && <small id="novedades-error" className="newsletter-error" role="alert">{error}</small>}
    </form>
  );
}

/** Pie de página del mockup V4 (T2-16). */
export default function Footer() {
  // La dirección la guarda el administrador en el panel «Local»; si el servidor no responde se muestra la ciudad.
  const [direccion, setDireccion] = useState("Pamplona, Norte de Santander");
  useEffect(() => {
    const control = new AbortController();
    pedirJson("/envio/local", { signal: control.signal })
      .then((l) => { if (l?.direccion) setDireccion(l.direccion); })
      .catch(() => {});
    return () => control.abort();
  }, []);
  return (
    <footer>
      <SeccionesOscurecen />
      <div className="footer-main">
        <div>
          <Link className="brand footer-brand" to="/">PIZZA<span>SMART</span></Link>
          <p>Pizza artesanal hecha sin atajos, en el corazón de Pamplona.</p>
        </div>
        <div><small>HORARIO</small><strong>Lun — Dom</strong><p>12:00 a 23:00</p></div>
        <div><small>LOCAL PAMPLONA</small><strong>{direccion}</strong><p>+57 601 555 0198</p></div>
        <div>
          <small>¿QUIERES NOVEDADES?</small>
          <Novedades />
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 PizzaSmart</span>
        <div>
          <Link to="/terminos">Términos</Link>
          <Link to="/privacidad">Privacidad</Link>
          <a href="mailto:hola@pizzasmart.co">Contacto</a>
        </div>
      </div>
    </footer>
  );
}
