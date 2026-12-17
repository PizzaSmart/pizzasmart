import { useCallback, useEffect, useState } from "react";
import { cambiarEstadoPedido, detallePedido, listarPedidos } from "../../api/pedidosAdmin.js";
import { Aviso, EstadoVacio } from "../../components/Estados.jsx";
import { useToast } from "../../context/Toast.jsx";
import { useApi } from "../../hooks/useApi.js";
import { precio } from "../../lib/formato.js";
import { CLASE, etiquetaEstado, haceCuanto, mensajeTransicion, siguienteEstado, textoAccion } from "../../lib/pedidosAdmin.js";
import { FILTROS, contarPorEstado, etiquetaFiltro, filtrarYOrdenar, mensajeVacio, textoEntrega, textoUnidades } from "../../lib/tablaPedidos.js";
import "./PedidosAdmin.css";

const REFRESCO_MS = 30000;

/** Pedidos del personal (HU-07, T4-38): tabla con filtros por estado y panel de detalle. Se avanza un solo paso (3 estados reales). */
export default function PedidosAdmin() {
  const toast = useToast();
  const { datos, error, cargando, reintentar } = useApi((signal) => listarPedidos({ signal }), []);
  const [filtro, setFiltro] = useState("TODOS");
  const [moviendo, setMoviendo] = useState(null);
  const [errorAccion, setErrorAccion] = useState("");
  const [seleccion, setSeleccion] = useState(null); // { id, cargando, datos, error }

  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) reintentar(); }, REFRESCO_MS);
    return () => clearInterval(t);
  }, [reintentar]);

  // Esc cierra el detalle del pedido (H-13).
  useEffect(() => {
    if (!seleccion) return undefined;
    const f = (e) => e.key === "Escape" && setSeleccion(null);
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, [seleccion]);

  const abrir = useCallback(async (p) => {
    setSeleccion({ id: p.id, cargando: true });
    try { setSeleccion({ id: p.id, datos: await detallePedido(p.id) }); }
    catch (e) { setSeleccion({ id: p.id, error: e }); }
  }, []);

  async function avanzar(p) {
    const sig = siguienteEstado(p.estado);
    if (!sig) return;
    setMoviendo(p.id);
    setErrorAccion("");
    try {
      await cambiarEstadoPedido(p.id, sig);
      toast(`Pedido ${p.codigo} pasó a «${etiquetaEstado(sig)}».`);
      if (seleccion?.id === p.id) abrir(p);
    } catch (e) {
      setErrorAccion(mensajeTransicion(e));
    } finally {
      setMoviendo(null);
      reintentar();
    }
  }

  const pedidos = datos ?? [];
  const cuentas = contarPorEstado(pedidos);
  const filas = filtrarYOrdenar(pedidos, filtro);
  const elegido = pedidos.find((p) => p.id === seleccion?.id) ?? null;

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
        <div className="ped-layout">
          <div className="ped-lista">
            <div className="ped-filtros" role="group" aria-label="Filtrar por estado">
              {FILTROS.map((f) => (
                <button key={f} type="button" aria-pressed={filtro === f} className={filtro === f ? "active" : ""} onClick={() => setFiltro(f)}>
                  {etiquetaFiltro(f)} <b>{cuentas[f]}</b>
                </button>
              ))}
            </div>

            {filas.length === 0 ? <p className="column-empty" role="status">{mensajeVacio(filtro)}</p> : (
              <div className="ped-scroll">
                <table className="ped-tabla" aria-label="Tabla de pedidos">
                  <thead><tr><th>Pedido</th><th>Cliente</th><th>Entrega</th><th>Hace</th><th className="num">Total</th><th>Estado</th><th>Acción</th></tr></thead>
                  <tbody>
                    {filas.map((p) => (
                      <tr key={p.id} className={seleccion?.id === p.id ? "elegido" : ""}>
                        <td data-etiqueta="Pedido"><button type="button" className="ped-abrir" onClick={() => abrir(p)} aria-label={`Ver detalle del pedido ${p.codigo}`} aria-pressed={seleccion?.id === p.id}>{p.codigo}</button></td>
                        <td data-etiqueta="Cliente">{p.nombre_cliente}<small>{textoUnidades(p.unidades)}</small></td>
                        <td data-etiqueta="Entrega">{textoEntrega(p.tipo_entrega)}</td>
                        <td data-etiqueta="Hace">{haceCuanto(p.creado_en)}</td>
                        <td data-etiqueta="Total" className="num">{precio(p.total)}</td>
                        <td data-etiqueta="Estado"><span className={CLASE[p.estado]}>{etiquetaEstado(p.estado)}</span></td>
                        <td data-etiqueta="Acción">
                          {textoAccion(p.estado)
                            ? <button type="button" className="primary" disabled={moviendo === p.id} onClick={() => avanzar(p)} aria-label={`${textoAccion(p.estado)} ${p.codigo}`}>{moviendo === p.id ? "Guardando…" : textoAccion(p.estado)}</button>
                            : <span className="ped-sin-accion">Sin acciones</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <aside className="ped-detalle" aria-label="Detalle del pedido" aria-live="polite">
            {!seleccion && <p className="ped-detalle-vacio">Elige un pedido de la tabla para ver el cliente, la dirección y los productos.</p>}
            {seleccion && <Detalle seleccion={seleccion} resumen={elegido} moviendo={moviendo === seleccion.id} onAvanzar={avanzar} onCerrar={() => setSeleccion(null)} />}
          </aside>
        </div>
      )}
    </>
  );
}

function Detalle({ seleccion, resumen, moviendo, onAvanzar, onCerrar }) {
  const d = seleccion.datos;
  const r = resumen ?? d;
  const estado = r?.estado ?? d?.estado;
  return (
    <div>
      <div className="ped-detalle-cab">
        <div><p className="eyebrow">PEDIDO</p><h2>{r?.codigo ?? `#${seleccion.id}`}</h2></div>
        <button type="button" className="ped-cerrar" onClick={onCerrar} aria-label="Cerrar el detalle">×</button>
      </div>
      {estado && <p><span className={CLASE[estado]}>{etiquetaEstado(estado)}</span></p>}
      {seleccion.cargando && <p role="status">Cargando detalle…</p>}
      {seleccion.error && <Aviso titulo="No se pudo cargar el detalle">{seleccion.error.message}</Aviso>}
      {d && (
        <>
          <dl className="ped-datos">
            <div><dt>Cliente</dt><dd>{d.cliente ?? d.nombre_cliente}</dd></div>
            <div><dt>Teléfono</dt><dd>{d.telefono ?? "Sin teléfono"}</dd></div>
            <div><dt>Entrega</dt><dd>{textoEntrega(d.tipo_entrega)}</dd></div>
            <div><dt>Dirección</dt><dd>{d.tipo_entrega === "RECOGER" ? "Recoge en el local" : d.direccion_envio ?? "Sin dirección"}</dd></div>
          </dl>
          <ul className="order-items" aria-label="Productos del pedido">
            {d.items.map((it, i) => (
              <li key={i}><span>{it.cantidad}× {it.nombre_producto ?? it.nombre} · {it.nombre_variante ?? it.variante}</span><b>{precio(it.precio_unitario_historico * it.cantidad)}</b></li>
            ))}
          </ul>
          {d.costo_envio > 0 && <p className="order-line"><span>Envío</span><b>{precio(d.costo_envio)}</b></p>}
          {d.descuento > 0 && <p className="order-line"><span>Descuento</span><b>−{precio(d.descuento)}</b></p>}
          <p className="order-line total"><span>Total</span><b>{precio(d.total)}</b></p>
          {textoAccion(estado) && (
            <button type="button" className="primary ped-avanzar" disabled={moviendo} onClick={() => onAvanzar({ ...(r ?? {}), id: seleccion.id, codigo: r?.codigo, estado })}>
              {moviendo ? "Guardando…" : textoAccion(estado)}
            </button>
          )}
        </>
      )}
    </div>
  );
}
