import { textoInsignia } from "../lib/horario.js";
import { useNavigate } from "react-router-dom";
import { Link } from "react-router-dom";
import { Flecha } from "../components/Iconos.jsx";
import useAnimacionesInicio from "../hooks/useAnimacionesInicio.js";

const PASOS = [
  ["01", "Elige tu favorita", "Explora el catálogo por categoría o pide ayuda al asistente."],
  ["02", "Escoge el tamaño", "Personal, mediana o familiar, con el precio real de cada una."],
  ["03", "Síguela en vivo", "Pendiente, en preparación y entregado, siempre en tu pantalla."],
];
const CINTA = ["MASA MADRE", "HORNO DE PIEDRA", "INGREDIENTES FRESCOS", "ENTREGA EN CALIENTE"];

/** Pantalla de Inicio según el mockup V4 (T2-15). */
export default function Inicio() {
  const ir = useNavigate();
  useAnimacionesInicio();
  return (
    <>
      <section className="hero" id="inicio">
        <div className="hero-copy">
          <div className="open-pill"><span />{textoInsignia()}</div>
          <h1>Pizza artesanal,<br />hecha <em>al momento.</em></h1>
          <p className="hero-text">Elige tu pizza, pídela a domicilio o para recoger y consulta el estado de tu pedido desde tu cuenta.</p>
          <div className="hero-actions">
            <button className="button button-primary" onClick={() => ir("/menu")}>Pedir ahora <Flecha /></button>
          </div>
          <div className="hero-proof">
            <div className="avatars"><span>CR</span><span>JP</span><span>LM</span></div>
            <div><div className="stars">★★★★★</div><small>4.9 · Más de 1.200 pedidos</small></div>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-image"><img src="/img/mockup/hero.jpg" alt="Pizza artesanal recién horneada con ingredientes frescos" /></div>
          <div className="floating-card live-card">
            <span className="pulse"><i /></span>
            <div><strong>Seguimiento en vivo</strong><small>Cada paso, en tu pantalla</small></div>
          </div>
          <div className="floating-card ingredient-card">
            <span>48h</span>
            <div><strong>Fermentación lenta</strong><small>Masa ligera y crujiente</small></div>
          </div>
        </div>
      </section>

      <section className="marquee" aria-label="Características">
        <div>
          {Array(8).fill(CINTA).flat().flatMap((t, i) => [
            <span key={`s${i}`} aria-hidden={i > 3 || undefined}>{t}</span>,
            <i key={`i${i}`} aria-hidden="true" />,
          ])}
        </div>
      </section>

      <section className="process section-wrap" data-aparece>
        <div className="process-intro">
          <p className="eyebrow">ASÍ DE FÁCIL</p>
          <h2>Tu pizza, sin complicaciones.</h2>
          <p>Del primer antojo al último bocado. Te mostramos qué pasa con tu pedido en cada momento.</p>
          <Link className="text-link light" to="/menu">Empezar mi pedido <Flecha /></Link>
        </div>
        <div className="steps">
          {PASOS.map(([n, t, d], i) => (
            <article key={n} data-aparece style={{ "--retraso": `${i * 120}ms` }}><span>{n}</span><div><h3>{t}</h3><p>{d}</p></div></article>
          ))}
        </div>
      </section>
    </>
  );
}
