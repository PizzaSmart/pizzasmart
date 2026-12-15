import { useOutletContext, useSearchParams } from "react-router-dom";
import { obtenerCategorias, obtenerProductos } from "../api/catalogo.js";
import { useApi } from "../hooks/useApi.js";
import TarjetaPizza from "../components/TarjetaPizza.jsx";
import { Flecha } from "../components/Iconos.jsx";
import { Aviso, EsqueletoTarjetas, EstadoVacio } from "../components/Estados.jsx";
import "./Menu.css";

/** Menú agrupado por categoría según el mockup V6 (T2-17). «Todas» muestra un bloque por categoría;
 *  la categoría activa vive en ?categoria=ID. */
export default function Menu() {
  const [params, setParams] = useSearchParams();
  const { abrirAsistente } = useOutletContext() ?? {};
  const categoriaId = Number(params.get("categoria")) || null;

  const categorias = useApi((signal) => obtenerCategorias({ signal }), []);
  const productos = useApi((signal) => obtenerProductos(categoriaId, { signal }), [categoriaId]);

  const elegir = (id) => setParams(id ? { categoria: String(id) } : {});
  const lista = categorias.datos ?? [];
  const categoriaActual = lista.find((c) => c.id === categoriaId) ?? null;
  const nombreDe = (id) => lista.find((c) => c.id === id)?.nombre ?? "";
  // La API responde 404 si la categoría de la URL no existe o está inactiva.
  const categoriaInvalida = Boolean(categoriaId) && productos.error?.esNoEncontrado;
  const verTodas = <button onClick={() => elegir(null)}>Ver todas las categorías</button>;

  const grupos = () => {
    const todos = productos.datos ?? [];
    if (categoriaActual) return [{ nombre: categoriaActual.nombre, items: todos, titulo: false }];
    const orden = lista.length ? lista : [...new Set(todos.map((p) => p.categoria_id))].map((id) => ({ id, nombre: "" }));
    return orden.map((c) => ({ nombre: c.nombre, items: todos.filter((p) => p.categoria_id === c.id), titulo: true })).filter((g) => g.items.length);
  };

  const contenido = () => {
    if (productos.cargando) return <EsqueletoTarjetas />;
    if (categoriaInvalida)
      return <EstadoVacio simbolo="404" titulo="Esa categoría ya no está disponible" accion={verTodas}>Mira el resto de la carta.</EstadoVacio>;
    if (productos.error)
      return (
        <Aviso titulo="No pudimos cargar las pizzas"
          accion={<button className="notice-button" onClick={productos.reintentar}>Reintentar</button>}>
          {productos.error.message}
        </Aviso>
      );
    if (productos.datos.length === 0)
      return categoriaActual ? (
        <EstadoVacio simbolo={categoriaActual.nombre.slice(0, 2).toUpperCase()} titulo={`Aún no hay productos en ${categoriaActual.nombre}`} accion={verTodas}>
          Esta categoría no tiene productos activos por ahora. Explora las demás categorías mientras la preparamos.
        </EstadoVacio>
      ) : (
        <EstadoVacio simbolo="TO" titulo="Aún no hay pizzas disponibles">Estamos actualizando la carta. Vuelve en unos minutos.</EstadoVacio>
      );
    return grupos().map((g) => (
      <div className="category-group" key={g.nombre || "sin-categoria"}>
        {g.titulo && <h3 className="category-title">{g.nombre} <small>{g.items.length}</small></h3>}
        <div className="pizza-grid">
          {g.items.map((p) => <TarjetaPizza key={p.id} producto={p} categoria={nombreDe(p.categoria_id) || g.nombre} />)}
        </div>
      </div>
    ));
  };

  return (
    <section className="menu-section section-wrap page-shell" id="menu">
      <div className="section-heading">
        <div><p className="eyebrow">CATÁLOGO</p><h2>Una pizza para cada antojo.</h2></div>
        <p>Recetas honestas, ingredientes seleccionados y ese borde que no vas a querer dejar.</p>
      </div>
      <div className="assistant-banner">
        <div><strong>¿No sabes qué pedir?</strong><span>Cuéntale al asistente tus gustos, presupuesto y número de personas.</span></div>
        <button className="button button-primary" onClick={abrirAsistente}>Abrir asistente <Flecha /></button>
      </div>
      <div className="filters" role="group" aria-label="Filtrar por categoría">
        {[{ id: null, nombre: "Todas" }, ...lista].map((c) => (
          <button key={c.id ?? "todas"} className={c.id === (categoriaActual?.id ?? null) ? "active" : ""} aria-pressed={c.id === (categoriaActual?.id ?? null)} onClick={() => elegir(c.id)}>{c.nombre}</button>
        ))}
        {categorias.error && <button className="filter-error" onClick={categorias.reintentar}>No se cargaron las categorías · Reintentar</button>}
      </div>
      <div aria-live="polite">{contenido()}</div>
    </section>
  );
}
