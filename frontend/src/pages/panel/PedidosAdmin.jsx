import { useCallback, useEffect, useState } from "react";
import { cambiarEstadoPedido, detallePedido, listarPedidos } from "../../api/pedidosAdmin.js";
import { Aviso, EstadoVacio } from "../../components/Estados.jsx";
import { useToast } from "../../context/Toast.jsx";
import { useApi } from "../../hooks/useApi.js";
import { precio } from "../../lib/formato.js";
import "./PedidosAdmin.css";
import { CLASE, ESTADOS, agruparPorEstado, etiquetaEstado, haceCuanto, mensajeTransicion, siguienteEstado, textoAccion } from "../../lib/pedidosAdmin.js";

const REFRESCO_MS = 30000;

/** Tablero de pedidos (HU-07, T3-07): 3 columnas, un solo paso adelante, detalle del pedido. */
export default function PedidosAdmin() {
  const toast = useToast();
  const { datos, error, cargando, reintentar } = useApi((signal) => listarPedidos({ signal }), []);
  const [moviendo, setMoviendo] = useState(null);
  const [errorAccion, setErrorAccion] = useState("");
  const [detalle, setDetalle] = useState(null); // {id, cargando, datos, error}

  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) reintentar(); }, REFRESCO_MS);
    return () => clearInterval(t);
  }, [reintentar]);

  async function avanzar(p) {
    const sig = siguienteEstado(p.estado);
    if (!sig) return;
    setMoviendo(p.id);
    setErrorAccion("");
    try {
      await cambiarEstadoPedido(p.id, sig);
      toast(`Pedido ${p.codigo} pasó a «${etiquetaEstado(sig)}».`);
    } catch (e) {
      setErrorAccion(mensajeTransicion(e));
    } finally {
      setMoviendo(null);
      reintentar();
    }
  }

  const abrirDetalle = useCallback(async (p) => {
    setDetalle({ id: p.id, resumen: p, cargando: true });
    try { setDetalle({ id: p.id, resumen: p, datos: await detallePedido(p.id) }); }
    catch (e) { setDetalle({ id: p.id, resumen: p, error: e }); }
  }, []);

  const pedidos = datos ?? [];
  const grupos = agruparPorEstado(pedidos);

  return (
    <>
      <header className="admin-topbar">
        <div><p>OPERACIÓN</p><h1>Pedidos</h1></div>
        <div className="admin-actions"><button onClick={reintentar} disabled={cargando}>{cargando ? "Actualizando…" : "Actualizar"}</button></div>
      </header>

      {errorAccion && <Aviso titulo="No se cambió el estado" accion={<button className="notice-button" onClick={() => setErrorAccion("")}>Entendido</button>}>{errorAccion}</Aviso>}
      {error && (
        <Aviso titulo={error.esProhibido ? "Sin permiso para ver pedidos" : "No pudimos cargar los pedidos"} accion={<button className="notice-button" onClick={reintentar}>Reintentar</button>}>{error.message}</Aviso>
      )}
      {cargando && !datos && <p className="detail-note" role="status">Cargando pedidos…</p>}

      {datos && pedidos.length === 0 && (
        <EstadoVacio simbolo="PD" titulo="Todavía no hay pedidos">Cuando un cliente pague, el pedido aparecerá aquí como «Pendiente».</EstadoVacio>
      )}

      {datos && pedidos.length > 0 && (
        <div className="order-board" aria-label="Tablero de pedidos">
          {ESTADOS.map((estado) => (
            <section key={estado} className="order-column" aria-label={etiquetaEstado(estado)}>
              <h2><span className={CLASE[estado]}>{etiquetaEstado(estado)}</span><b>{grupos[estado].length}</b></h2>
              {grupos[estado].length === 0 && <p className="column-empty">Sin pedidos</p>}
              {grupos[estado].map((p) => (
                <article key={p.id} className="order-card">
                  <button className="order-open" onClick={() => abrirDetalle(p)} aria-label={`Ver detalle del pedido ${p.codigo}`}>
                    <strong>{p.codigo}</strong>
                    <span>{p.nombre_cliente}</span>
                    <small>{p.unidades} {p.unidades === 1 ? "pizza" : "pizzas"} · {p.tipo_entrega === "RECOGER" ? "Recoger" : "Domicilio"} · {haceCuanto(p.creado_en)}</small>
                  </button>
                  <div className="order-foot">
                    <b>{precio(p.total)}</b>
                    {textoAccion(p.estado) && (
                      <button className="primary" disabled={moviendo === p.id} onClick={() => avanzar(p)}>{moviendo === p.id ? "Guardando…" : textoAccion(p.estado)}</button>
                    )}
                  </div>
                </article>
              ))}
            </section>
          ))}
        </div>
      )}

      {detalle && <DetalleModal detalle={detalle} onCerrar={() => setDetalle(null)} />}
    </>
  );
}

function DetalleModal({ detalle, onCerrar }) {
  useEffect(() => {
    const f = (e) => e.key === "Escape" && onCerrar();
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, [onCerrar]);
  const r = detalle.resumen;
  const d = detalle.datos;
  return (
    <div className="login-overlay visible" onClick={onCerrar}>
      <div className="login-modal" role="dialog" aria-modal="true" aria-labelledby="detalle-pedido" onClick={(e) => e.stopPropagation()}>
        <button className="login-close" onClick={onCerrar} aria-label="Cerrar">×</button>
        <p className="eyebrow">PEDIDO</p>
        <h2 id="detalle-pedido">{r.codigo}</h2>
        <p><span className={CLASE[r.estado]}>{etiquetaEstado(r.estado)}</span> · {r.nombre_cliente}</p>
        {detalle.cargando && <p role="status">Cargando detalle…</p>}
        {detalle.error && <Aviso titulo="No se pudo cargar el detalle">{detalle.error.message}</Aviso>}
        {d && (
          <>
            <ul className="order-items">
              {d.items.map((it, i) => (
                <li key={i}><span>{it.cantidad}× {it.nombre_producto ?? it.nombre} · {it.nombre_variante ?? it.variante}</span><b>{precio(it.precio_unitario_historico * it.cantidad)}</b></li>
              ))}
            </ul>
            {d.costo_envio > 0 && <p className="order-line"><span>Envío</span><b>{precio(d.costo_envio)}</b></p>}
            {d.descuento > 0 && <p className="order-line"><span>Descuento</span><b>−{precio(d.descuento)}</b></p>}
            <p className="order-line total"><span>Total</span><b>{precio(d.total)}</b></p>
          </>
        )}
      </div>
    </div>
  );
}
