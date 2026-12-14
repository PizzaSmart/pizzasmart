
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { obtenerProducto } from "../api/catalogo.js";
import { useCart } from "../context/CartContext.jsx";
import { useApi } from "../hooks/useApi.js";
import { centimetros, precio, variantePorDefecto } from "../lib/formato.js";
import { MAX_POR_VARIANTE } from "../lib/carrito.js";
import { ImagenPizza } from "../components/TarjetaPizza.jsx";
import { Aviso, EstadoVacio } from "../components/Estados.jsx";

function EsqueletoDetalle() {
  return (
    <div className="product-detail" aria-busy="true" aria-label="Cargando pizza">
      <div className="product-detail-image skeleton" />
      <div className="product-detail-info">
        <div className="skeleton skeleton-line w40" /><div className="skeleton skeleton-line w60 tall" />
        <div className="skeleton skeleton-line" /><div className="skeleton skeleton-block" />
      </div>
    </div>
  );
}

/** Detalle de pizza (T2-01): elegir tamaño y agregar al carrito con el límite de 10 por variante. */
export default function DetallePizza() {
  const { id } = useParams();
  const [busqueda] = useSearchParams();
  const ir = useNavigate();
  const { agregarPizza, errorLimite, usaCarrito } = useCart();
  const { datos: p, error, cargando, reintentar } = useApi((signal) => obtenerProducto(id, { signal }), [id]);
  const [varianteId, setVarianteId] = useState(null);
  const [mostrarLimite, setMostrarLimite] = useState(false);

  useEffect(() => {
    // Si viene ?variante=ID desde el asistente, seleccionar esa variante si está activa.
    const pedida = p?.variantes.find(
      (v) => String(v.id) === busqueda.get("variante") && v.activo !== false
    );

    setVarianteId(
      p ? (pedida ?? variantePorDefecto(p.variantes))?.id ?? null : null
    );
    setMostrarLimite(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p]);

  const volver = <Link className="back-link" to="/menu">← Volver al menú</Link>;
  const envolver = (hijo) => <section className="section-wrap page-shell">{volver}{hijo}</section>;

  if (cargando) return envolver(<EsqueletoDetalle />);
  if (error?.esNoEncontrado)
    return envolver(
      <EstadoVacio simbolo="404" titulo="Esta pizza ya no está en el menú" accion={<button onClick={() => ir("/menu")}>Volver al menú</button>}>
        El producto fue retirado del catálogo. Revisa las demás pizzas disponibles.
      </EstadoVacio>,
    );
  if (error)
    return envolver(
      <Aviso titulo="No pudimos cargar la pizza" accion={<button className="notice-button" onClick={reintentar}>Reintentar</button>}>{error.message}</Aviso>,
    );

  const variante = p.variantes.find((v) => v.id === varianteId);
  const disponible = p.disponible !== false && Boolean(variante);

  return envolver(
    <div className="product-detail">
      <div className="product-detail-image">
        <ImagenPizza producto={p} />
        {!disponible && <span className="card-label">No disponible</span>}
      </div>
      <div className="product-detail-info">
        <p className="eyebrow">{p.categoria.nombre.toUpperCase()}</p>
        <h1>{p.nombre}</h1>
        <p className="detail-lead">{p.descripcion}</p>
        {!disponible && (
          <div className="inline-notice warning" role="alert"><strong>Producto no disponible</strong><span>Esta pizza no se puede pedir por ahora. Puedes elegir otra del menú o pedirle una recomendación al asistente.</span></div>
        )}
        <h4>Ingredientes</h4>
        {p.ingredientes.length === 0 ? <p className="detail-note">Ingredientes no disponibles.</p> : (
          <div className="ingredient-chips">
            {p.ingredientes.map((i) => <span key={i.id}>{i.nombre}{i.es_vegetariano && <span className="sr-only"> (vegetariano)</span>}</span>)}
          </div>
        )}
        <h4 id="tamanos">Elige el tamaño</h4>
        {p.variantes.length === 0 ? (
          <Aviso tono="warn" titulo="Sin tamaños disponibles">Esta pizza aún no tiene tamaños configurados.</Aviso>
        ) : (
          <div className="size-options" role="radiogroup" aria-labelledby="tamanos">
            {p.variantes.map((v) => {
              const cm = centimetros(v.nombre);
              return (
                <button key={v.id} role="radio" aria-checked={v.id === varianteId} className={v.id === varianteId ? "active" : ""}
                  onClick={() => { setVarianteId(v.id); setMostrarLimite(false); }} disabled={p.disponible === false}>
                  <strong>{v.nombre}</strong><small>{cm ? `${cm} cm` : " "}</small><span>{precio(v.precio_total)}</span>
                </button>
              );
            })}
          </div>
        )}
        {mostrarLimite && errorLimite && <div className="inline-notice error" role="alert"><span>{errorLimite}</span></div>}
        {usaCarrito ? (
          <>
            <button className="button button-primary detail-add" disabled={!disponible}
              onClick={() => setMostrarLimite(!agregarPizza(p, variante))}>
              {disponible ? `Agregar al carrito · ${precio(variante.precio_total)}` : "No disponible"}
            </button>
            <small className="detail-note">Máximo {MAX_POR_VARIANTE} unidades por variante en cada pedido.</small>
          </>
        ) : (
          // Administrador y empleados no compran: ven la pizza como la ve el cliente, sin carrito.
          <small className="detail-note">Vista de consulta para el personal: los pedidos los hacen los clientes.</small>
        )}
      </div>
    </div>,
  );
}
