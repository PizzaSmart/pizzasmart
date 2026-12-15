import { Link } from "react-router-dom";
import { Flecha } from "./Iconos.jsx";
import SeccionesOscurecen from "./SeccionesOscurecen.jsx";

/** Pie de página del mockup V4 (T2-16). */
export default function Footer() {
  return (
    <footer>
      <SeccionesOscurecen />
      <div className="footer-main">
        <div>
          <Link className="brand footer-brand" to="/">PIZZA<span>SMART</span></Link>
          <p>Pizza artesanal hecha sin atajos, en el corazón de Pamplona.</p>
        </div>
        <div><small>HORARIO</small><strong>Lun — Dom</strong><p>12:00 a 23:00</p></div>
        <div><small>LOCAL PAMPLONA</small><strong>Calle 106 # 18A–32</strong><p>+57 601 555 0198</p></div>
        <div>
          <small>¿QUIERES NOVEDADES?</small>
          <div className="newsletter">
            <input type="email" placeholder="tu@email.com" aria-label="Correo electrónico" />
            <button type="button" aria-label="Suscribirme"><Flecha /></button>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 PizzaSmart</span>
        <div>
          <Link to="/">Términos</Link>
          <Link to="/">Privacidad</Link>
          <a href="mailto:hola@pizzasmart.co">Contacto</a>
        </div>
      </div>
    </footer>
  );
}
