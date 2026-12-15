import { estadisticasProductos } from "../../api/estadisticas.js";
import { Aviso, EstadoVacio } from "../../components/Estados.jsx";
import { useApi } from "../../hooks/useApi.js";
import { estaVacio, indicadores, prepararTop, textoUnidades } from "../../lib/estadisticas.js";
import { precio } from "../../lib/formato.js";
import "./Estadisticas.css";

/** Pestaña del panel (se registra sola en Panel.jsx). Reemplaza a «Más vendidas». */
export const pestana = { ruta: "estadisticas", etiqueta: "Estadísticas", orden: 80 };

const LIMITE = 5;

/** Indicadores de ventas y las 5 pizzas más vendidas (T4-39, HU-10). Solo ADMIN. Todo viene de datos reales del servidor. */
export default function Estadisticas() {
  const { datos, error, cargando, reintentar } = useApi((signal) => estadisticasProductos({ limite: LIMITE, signal }), []);
  const vacio = datos && estaVacio(datos);
  const top = datos ? prepararTop(datos.productos) : [];

  return (
    <>
      <header className="admin-topbar">
        <div><p>ESTADÍSTICAS</p><h1>Ventas y pizzas más vendidas</h1></div>
        <div className="admin-actions"><button onClick={reintentar} disabled={cargando}>{cargando ? "Actualizando…" : "Actualizar"}</button></div>
      </header>

      {cargando && !datos && <p className="detail-note" role="status">Cargando estadísticas…</p>}
      {error && (
        <Aviso titulo={error.esProhibido ? "Solo el administrador ve las estadísticas" : "No pudimos cargar las estadísticas"} accion={<button className="notice-button" onClick={reintentar}>Reintentar</button>}>
          {error.esNoEncontrado ? "El servidor todavía no tiene las estadísticas disponibles." : error.message}
        </Aviso>
      )}

      {vacio && <EstadoVacio simbolo="0" titulo="Aún no hay ventas que mostrar">Las estadísticas cuentan los pedidos en estado «Entregado». Cuando haya pedidos entregados aparecerán aquí.</EstadoVacio>}

      {datos && !vacio && (
        <>
          <section className="kpi-grid" aria-label="Indicadores de ventas">
            {indicadores(datos.resumen).map((k) => (
              <article key={k.id} className="kpi-card">
                <h2>{k.titulo}</h2>
                <strong>{k.valor}</strong>
                <small>{k.nota}</small>
              </article>
            ))}
          </section>

          <section className="est-card" aria-label="Las cinco pizzas más vendidas">
            <h2 className="est-titulo">Las {LIMITE} pizzas más vendidas</h2>
            {top.length === 0 ? <p className="est-note">Todavía no hay pizzas entregadas.</p> : (
              <ol className="est-list">
                {top.map((p) => (
                  <li key={p.producto_id} className="est-item">
                    <span className="est-rank" aria-label={`Puesto ${p.posicion}`}>{p.posicion}</span>
                    <div>
                      <span className="est-name">{p.nombre}</span>
                      <small className="est-cat">{p.categoria} · en {p.pedidos} {p.pedidos === 1 ? "pedido" : "pedidos"}</small>
                      <div className="est-bar" aria-hidden="true"><i style={{ width: `${p.porcentaje}%` }} /></div>
                    </div>
                    <div className="est-values"><strong>{textoUnidades(p.unidades)}</strong><span>{precio(p.ingresos)}</span></div>
                  </li>
                ))}
              </ol>
            )}
            <p className="est-note">Solo cuentan pedidos «Entregado». La barra compara cada pizza con la más vendida; el valor siempre está escrito.</p>
          </section>
        </>
      )}
    </>
  );
}
