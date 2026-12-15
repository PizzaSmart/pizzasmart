import { masVendidas } from "../../api/ventas.js";
import { alFallarImagen } from "../../components/TarjetaPizza.jsx";
import { Aviso, EstadoVacio } from "../../components/Estados.jsx";
import { useApi } from "../../hooks/useApi.js";
import { precio } from "../../lib/formato.js";
import { LIMITE_TOP, normalizarRanking, prepararDestacadas, prepararTop, textoUnidades, totalIngresos, totalUnidades } from "../../lib/ventas.js";
import "./MasVendidas.css";

/** Panel visual de las cinco pizzas más vendidas (HU-10, T4-08, UI-08). Solo ADMIN. */
export default function MasVendidas() {
  const { datos, error, cargando, reintentar } = useApi((signal) => masVendidas({ limite: LIMITE_TOP, signal }), []);
  const ranking = datos ? normalizarRanking(datos) : null;
  const destacadas = ranking?.tipo === "DESTACADAS";
  const top = !ranking ? [] : destacadas ? prepararDestacadas(ranking.items) : prepararTop(ranking.items);
  const hayIngresos = top.some((p) => p.ingresos != null);

  return (
    <>
      <header className="admin-topbar">
        <div><p>ESTADÍSTICAS</p><h1>Las 5 pizzas más vendidas</h1></div>
        <div className="admin-actions"><button onClick={reintentar} disabled={cargando}>{cargando ? "Actualizando…" : "Actualizar"}</button></div>
      </header>

      {cargando && !datos && <p className="detail-note" role="status">Cargando ventas…</p>}
      {error && (
        <Aviso titulo={error.esProhibido ? "Solo el administrador ve las estadísticas" : error.esNoEncontrado ? "El ranking de ventas aún no está disponible" : "No pudimos cargar las ventas"}
          accion={<button className="notice-button" onClick={reintentar}>Reintentar</button>}>
          {error.esNoEncontrado ? "El servidor todavía no tiene la consulta de más vendidas." : error.message}
        </Aviso>
      )}

      {destacadas && (
        <Aviso titulo="Aún no hay ventas entregadas">{ranking.aviso ?? "Estas son pizzas destacadas de la casa, no un ranking de popularidad."}</Aviso>
      )}

      {datos && top.length === 0 && (
        <EstadoVacio simbolo="TOP" titulo="Aún no hay ventas que mostrar">
          El ranking cuenta las unidades de pedidos en estado «Entregado». Cuando haya pedidos entregados aparecerán aquí.
        </EstadoVacio>
      )}

      {top.length > 0 && (
        <section className="top-card" aria-label="Ranking de las pizzas más vendidas">
          {!destacadas && (
            <div className="top-summary">
              <span><b>{totalUnidades(top)}</b>unidades en el top {top.length}</span>
              {hayIngresos && <span><b>{precio(totalIngresos(top))}</b>ingresos del top {top.length}</span>}
            </div>
          )}
          <ol className="top-list">
            {top.map((p) => (
              <li key={p.producto_id ?? p.nombre} className="top-item">
                <span className="top-rank" aria-label={destacadas ? undefined : `Puesto ${p.posicion}`}>{destacadas ? "★" : p.posicion}</span>
                {p.imagen_url ? <img src={p.imagen_url} alt="" onError={alFallarImagen} /> : <div className="cat-noimg">Pizza</div>}
                <div>
                  <span className="top-name">{p.nombre}</span>
                  {!destacadas && <div className="top-bar" aria-hidden="true"><i style={{ width: `${p.porcentaje}%` }} /></div>}
                </div>
                <div className="top-values">
                  {destacadas ? <strong>Desde {precio(p.precio_desde)}</strong> : <strong>{textoUnidades(p.unidades)}</strong>}
                  {!destacadas && p.ingresos != null && <span>{precio(p.ingresos)}</span>}
                </div>
              </li>
            ))}
          </ol>
          <p className="top-note">{destacadas ? "Destacados de la casa: todavía no hay pedidos «Entregado» para armar el ranking." : "Solo cuentan pedidos «Entregado». La barra compara cada pizza con la primera."}</p>
        </section>
      )}
    </>
  );
}
