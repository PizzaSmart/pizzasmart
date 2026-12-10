import { pedirJson } from "../../api/cliente.js";
import { Aviso, EstadoVacio } from "../../components/Estados.jsx";
import { useApi } from "../../hooks/useApi.js";

/** Las cinco pizzas con más unidades entregadas (GET /recomendaciones/mas-vendidas). */
export default function MasVendidas() {
  const { datos, error, cargando, reintentar } = useApi((signal) => pedirJson("/recomendaciones/mas-vendidas?limite=5", { signal }), []);
  const items = datos?.tipo === "MAS_VENDIDAS" ? datos.items : [];
  const maximo = Math.max(1, ...items.map((i) => i.unidades_entregadas));
  return (
    <>
      <header className="admin-topbar">
        <div><p>ESTADÍSTICAS</p><h1>Más vendidas</h1></div>
        <div className="admin-actions"><button onClick={reintentar} disabled={cargando}>{cargando ? "Actualizando…" : "Actualizar"}</button></div>
      </header>
      {error && <Aviso titulo="No pudimos cargar las estadísticas" accion={<button className="notice-button" onClick={reintentar}>Reintentar</button>}>{error.message}</Aviso>}
      {cargando && !datos && <p className="detail-note" role="status">Cargando estadísticas…</p>}
      {datos && items.length === 0 && <EstadoVacio simbolo="TOP" titulo="Todavía no hay ventas">El ranking aparece cuando haya pedidos entregados.</EstadoVacio>}
      {items.length > 0 && (
        <section className="admin-table-card" aria-label="Pizzas más vendidas">
          <ol className="rank-list">
            {items.map((i) => (
              <li key={i.producto_id}>
                <span className="rank-pos">{i.puesto}</span>
                <strong>{i.nombre}</strong>
                <span className="rank-bar" aria-hidden="true"><i style={{ width: `${(i.unidades_entregadas / maximo) * 100}%` }} /></span>
                <span className="rank-units">{i.unidades_entregadas} {i.unidades_entregadas === 1 ? "unidad" : "unidades"}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
