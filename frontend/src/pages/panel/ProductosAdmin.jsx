import { useCallback, useState } from "react";
import { actualizarProducto, cambiarActivo, crearProducto, listarProductosAdmin } from "../../api/admin.js";
import { obtenerCategorias } from "../../api/catalogo.js";
import { alFallarImagen } from "../../components/TarjetaPizza.jsx";
import FormularioProducto from "../../components/admin/FormularioProducto.jsx";
import { Aviso, EstadoVacio } from "../../components/Estados.jsx";
import { useToast } from "../../context/Toast.jsx";
import { useApi } from "../../hooks/useApi.js";
import { claseEstado, estadoProducto } from "../../lib/productoAdmin.js";
import { precio } from "../../lib/formato.js";
import "./ProductosAdmin.css";

/** Productos y variantes (HU-06, T3-05). Lista, crear, editar y desactivar/activar (sin borrar). */
export default function ProductosAdmin() {
  const toast = useToast();
  const { datos, error, cargando, reintentar } = useApi(
    async (signal) => {
      const [productos, categorias] = await Promise.all([listarProductosAdmin({ signal }), obtenerCategorias({ signal })]);
      return { productos, categorias };
    }, []);
  const [formulario, setFormulario] = useState(null); // {producto} | {} | null
  const [aDesactivar, setADesactivar] = useState(null);
  const [trabajando, setTrabajando] = useState(false);
  const [errorAccion, setErrorAccion] = useState(null);

  const guardar = useCallback(async (payload) => {
    const editando = formulario?.producto;
    const guardado = editando ? await actualizarProducto(editando.id, payload) : await crearProducto(payload);
    setFormulario(null);
    toast(editando ? `Cambios guardados en ${guardado?.nombre ?? payload.nombre}. Los clientes ya ven los nuevos datos.` : `Producto ${guardado?.nombre ?? payload.nombre} creado.`);
    reintentar();
  }, [formulario, toast, reintentar]);

  async function cambiarEstado(p, activo) {
    setTrabajando(true);
    setErrorAccion(null);
    try {
      await cambiarActivo(p.id, activo);
      toast(activo ? `${p.nombre} activado de nuevo en el catálogo.` : `${p.nombre} desactivado. Ya no se ofrece en el catálogo; el historial se conserva.`);
      setADesactivar(null);
      reintentar();
    } catch (e) {
      setErrorAccion(e);
      setADesactivar(null);
    } finally { setTrabajando(false); }
  }

  const productos = datos?.productos ?? [];
  const categorias = datos?.categorias ?? [];
  const nombreCategoria = (p) => p.categoria?.nombre ?? categorias.find((c) => c.id === p.categoria_id)?.nombre ?? "";

  return (
    <>
      <header className="admin-topbar">
        <div><p>CATÁLOGO</p><h1>Productos y variantes</h1></div>
        <div className="admin-actions">
          <button className="primary" disabled={!datos} onClick={() => setFormulario({})}>+ Nuevo producto</button>
        </div>
      </header>

      {errorAccion && (
        <Aviso titulo="No se pudo completar la acción" accion={<button className="notice-button" onClick={() => setErrorAccion(null)}>Entendido</button>}>{errorAccion.message}</Aviso>
      )}

      {cargando && <p className="detail-note" role="status">Cargando productos…</p>}
      {error && (
        <Aviso titulo={error.esProhibido ? "Solo el administrador puede editar el catálogo" : error.esNoEncontrado ? "El catálogo administrativo aún no está disponible" : "No pudimos cargar los productos"}
          accion={<button className="notice-button" onClick={reintentar}>Reintentar</button>}>
          {error.esNoEncontrado ? "El servidor no tiene todavía la API de administración del catálogo (T3-09)." : error.message}
        </Aviso>
      )}

      {datos && productos.length === 0 && (
        <EstadoVacio simbolo="PR" titulo="Aún no hay productos" accion={<button onClick={() => setFormulario({})}>Crear el primero</button>}>
          Crea una pizza con sus tamaños y precios para que aparezca en el menú.
        </EstadoVacio>
      )}

      {datos && productos.length > 0 && (
        <section className="admin-table-card products-table" aria-label="Lista de productos">
          <div className="admin-table">
            <div className="admin-row head"><span>PRODUCTO</span><span>VARIANTES Y PRECIOS</span><span>ESTADO</span><span>ACCIONES</span></div>
            {productos.map((p) => (
              <div className="admin-row" key={p.id}>
                <div className="product-cell">
                  {p.imagen_url ? <img src={p.imagen_url} alt="" onError={alFallarImagen} /> : <div className="cat-noimg">Sin imagen</div>}
                  <div><strong>{p.nombre}</strong><small>{nombreCategoria(p)}</small></div>
                </div>
                <span className="variant-summary">
                  {p.variantes.map((v) => <i key={v.id} className={v.activo === false ? "off" : ""}>{v.nombre} {precio(v.precio_total)}</i>)}
                </span>
                <span className={claseEstado(p)}>{estadoProducto(p)}</span>
                <span className="row-actions">
                  <button onClick={() => setFormulario({ producto: p })} aria-label={`Editar ${p.nombre}`}>Editar</button>
                  {p.activo === false
                    ? <button disabled={trabajando} onClick={() => cambiarEstado(p, true)} aria-label={`Activar ${p.nombre}`}>Activar</button>
                    : <button className="danger" onClick={() => setADesactivar(p)} aria-label={`Desactivar ${p.nombre}`}>Desactivar</button>}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {formulario && (
        <FormularioProducto producto={formulario.producto} categorias={categorias} onCancelar={() => setFormulario(null)} onGuardar={guardar} />
      )}

      {aDesactivar && (
        <div className="login-overlay visible" onClick={() => setADesactivar(null)}>
          <div className="login-modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirmar-titulo" onClick={(e) => e.stopPropagation()}>
            <div className="confirm-icon">!</div>
            <h2 id="confirmar-titulo">¿Desactivar {aDesactivar.nombre}?</h2>
            <p>{aDesactivar.tiene_pedidos
              ? "Este producto tiene pedidos previos. Dejará de ofrecerse en el catálogo, pero no se borra nada: el historial de pedidos se conserva."
              : "Dejará de ofrecerse en el catálogo. Podrás activarlo de nuevo cuando quieras."}</p>
            <div className="form-actions">
              <button onClick={() => setADesactivar(null)}>Mantener activo</button>
              <button className="primary danger" disabled={trabajando} onClick={() => cambiarEstado(aDesactivar, false)}>{trabajando ? "Desactivando…" : "Desactivar producto"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
