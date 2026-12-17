import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { listarMisPedidos, obtenerPedido } from "../api/pedidos.js";
import { useApi } from "../hooks/useApi.js";
import { precio } from "../lib/formato.js";
import { etiquetaPedido, ETIQUETA_ESTADO, fechaCorta, ORDEN_ESTADOS } from "../lib/pedidosLocales.js";

const CLASE_ESTADO = { PENDIENTE: "pending", EN_PREPARACION: "cooking", ENTREGADO: "done" };
const TITULOS = ["Tu pedido está pendiente", "Tu pizza está en preparación", "Tu pedido fue entregado"];
const PASOS = [["Pendiente", "Recibimos tu pedido y el pago"], ["En preparación", "Estamos armando tus pizzas"], ["Entregado", "Que lo disfrutes"]];

function Seguimiento({ pedido }) {
  const t = ORDEN_ESTADOS.indexOf(pedido.estado);
  const fecha = fechaCorta(pedido.actualizado_en ?? pedido.creado_en);
  return (
    <div className="tracking">
      <div className="tracking-summary">
        <p className="eyebrow">PEDIDO #{etiquetaPedido(pedido)}</p>
        <h2>{TITULOS[t]}</h2>
        <p className="arrival-label">Última actualización</p>
        <strong className="arrival-time small">{fecha}</strong>
        <ul className="detail-items light">
          {(pedido.items ?? []).map((l) => (
            <li key={`${l.producto_id}-${l.variante_id}`}><span>{l.cantidad} × {l.nombre_producto ?? l.nombre} <small>{l.nombre_variante ?? l.variante}</small></span><strong>{precio(l.precio_unitario_historico * l.cantidad)}</strong></li>
          ))}
          {Number(pedido.costo_envio) > 0 && <li><span>Envío</span><strong>{precio(pedido.costo_envio)}</strong></li>}
          <li className="total"><span>Total pagado</span><strong>{precio(pedido.total)}</strong></li>
        </ul>
      </div>
      <div className="tracking-timeline">
        {PASOS.map(([n, d], i) => (
          <div key={n} className={`tracking-step ${i < t ? "done" : i === t ? (t === 2 ? "done" : "active") : ""}`}>
            <span><i /></span>
            <div><strong>{n}</strong><small>{i === t ? `${d} · ${fecha}` : d}</small></div>
          </div>
        ))}
      </div>
    </div>
  );
}

const REFRESCO_MS = 20000;

/** «Mis pedidos»: pedidos del cliente leídos del servidor (GET /pedidos/mis); el estado se refresca solo. */
export default function MisPedidos() {
  const { expirar } = useAuth();
  const { id } = useParams();
  const ir = useNavigate();
  const lista = useApi((signal) => listarMisPedidos(signal), []);
  const pedidos = lista.datos ?? [];
  const actual = pedidos.find((p) => String(p.id) === id) ?? pedidos[0];
  const detalle = useApi((signal) => (actual ? obtenerPedido(actual.id, signal) : Promise.resolve(null)), [actual?.id, actual?.estado]);

  // El personal cambia el estado desde el panel: se consulta de nuevo cada 20 s mientras la pestaña esté visible.
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") lista.reintentar(); }, REFRESCO_MS);
    return () => clearInterval(t);
  }, [lista.reintentar]);

  return (
    <section className="section-wrap page-shell">
      <div className="section-heading">
        <div><p className="eyebrow">MIS PEDIDOS</p><h2>Sigue tu pedido.</h2></div>
        <p>Pendiente, en preparación y entregado: cada cambio se refleja aquí.</p>
      </div>
      {lista.cargando && !lista.datos ? (
        <p className="demo-note">Cargando tus pedidos…</p>
      ) : lista.error && !lista.datos ? (
        <div className="empty-state-card stats-empty">
          <h3>No pudimos cargar tus pedidos</h3>
          <p>{lista.error.message ?? "Revisa tu conexión e inténtalo de nuevo."}</p>
          <button onClick={lista.reintentar}>Reintentar</button>
        </div>
      ) : pedidos.length === 0 ? (
        <div className="empty-state-card stats-empty">
          <div className="empty-symbol">PE</div>
          <h3>Aún no tienes pedidos</h3>
          <p>Cuando hagas tu primer pedido aparecerá aquí con su estado y recibo.</p>
          <button onClick={() => ir("/menu")}>Hacer mi primer pedido</button>
        </div>
      ) : (
        <div className="client-orders">
          <div className="orders-list">
            {pedidos.map((p) => (
              <button key={p.id} className={actual?.id === p.id ? "active" : ""} onClick={() => ir(`/pedidos/${p.id}`)}>
                <strong>#{etiquetaPedido(p)}</strong>
                <small>{fechaCorta(p.creado_en)}</small>
                <span className={`status ${CLASE_ESTADO[p.estado]}`}>{ETIQUETA_ESTADO[p.estado]}</span>
                <b>{precio(p.total)}</b>
              </button>
            ))}
          </div>
          {actual && <Seguimiento pedido={{ ...actual, ...(detalle.datos?.id === actual.id ? detalle.datos : {}), estado: actual.estado }} />}
        </div>
      )}
      <p className="demo-note">El estado se actualiza solo cada pocos segundos. <Link to="/menu">Seguir pidiendo</Link>
        {import.meta.env.VITE_MODO_DEMO === "true" && <> · <button className="demo-link inline" onClick={expirar}>Demo: simular sesión vencida</button></>}
      </p>
    </section>
  );
}
