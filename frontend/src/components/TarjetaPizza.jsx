import { useNavigate } from "react-router-dom";
import { precio } from "../lib/formato.js";

export const IMAGEN_RESPALDO = "/img/pizza-0.jpg";

/** Si la imagen del producto no carga (archivo inexistente, URL rota) se muestra la imagen genérica en vez del icono roto. */
export const alFallarImagen = (e) => {
  if (!e.currentTarget.src.endsWith(IMAGEN_RESPALDO)) e.currentTarget.src = IMAGEN_RESPALDO;
};

export function ImagenPizza({ producto, ...props }) {
  return <img src={producto.imagen_url || IMAGEN_RESPALDO} alt={`Pizza ${producto.nombre}`} loading="lazy" onError={alFallarImagen} {...props} />;
}

/** Tarjeta de la carta (T2-17/T2-18). `precio_desde` lo calcula el backend; si falta, se usa el precio base. */
export default function TarjetaPizza({ producto, categoria }) {
  const ir = useNavigate();
  const disponible = producto.disponible !== false;
  return (
    <article className={disponible ? "pizza-card" : "pizza-card unavailable"} onClick={(e) => { if (!e.target.closest("button")) ir(`/pizza/${producto.id}`); }}>
      <div className="pizza-image">
        <ImagenPizza producto={producto} />
        <span className="card-label">{disponible ? categoria : "No disponible"}</span>
      </div>
      <div className="pizza-content">
        <div className="pizza-title">
          <h3>{producto.nombre}</h3>
          <strong>Desde {precio(producto.precio_desde ?? producto.precio_base)}</strong>
        </div>
        <p>{producto.descripcion}</p>
        <button onClick={() => ir(`/pizza/${producto.id}`)} aria-label={`Ver detalle de ${producto.nombre}`}>
          Ver detalle<span>+</span>
        </button>
      </div>
    </article>
  );
}
