import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { precio } from "../lib/formato.js";
import { etiquetaPedido, ETIQUETA_ESTADO, fechaCorta, listarPedidos, ORDEN_ESTADOS } from "../lib/pedidosLocales.js";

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
          {pedido.items.map((l) => (
            <li key={`${l.producto_id}-${l.variante_id}`}><span>{l.cantidad} × {l.nombre} <small>{l.variante}</small></span><strong>{precio(l.precio_unitario_historico * l.cantidad)}</strong></li>
          ))}
          {pedido.costo_envio > 0 && <li><span>Envío</span><strong>{precio(pedido.costo_envio)}</strong></li>}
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

/** «Mis pedidos»: comprobante y estado de los pedidos del cliente (T2-08). */
export default function MisPedidos() {
  const { usuario, expirar } = useAuth();
  const { id } = useParams();
  const ir = useNavigate();
  const pedidos = useMemo(() => listarPedidos(usuario.email), [usuario.email, id]);
  const actual = pedidos.find((p) => String(p.id) === id) ?? pedidos[0];

  return (
    <section className="section-wrap page-shell">
      <div className="section-heading">
        <div><p className="eyebrow">MIS PEDIDOS</p><h2>Sigue tu pedido.</h2></div>
        <p>Pendiente, en preparación y entregado: cada cambio se refleja aquí.</p>
      </div>
      {pedidos.length === 0 ? (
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
          {actual && <Seguimiento pedido={actual} />}
        </div>
      )}
      <p className="demo-note">Los pedidos se guardan en este navegador. <Link to="/menu">Seguir pidiendo</Link>
        {import.meta.env.VITE_MODO_DEMO === "true" && <> · <button className="demo-link inline" onClick={expirar}>Demo: simular sesión vencida</button></>}
      </p>
    </section>
  );
}
