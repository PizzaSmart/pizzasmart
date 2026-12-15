import { useState } from "react";
import { actualizarCategoria, crearCategoria, eliminarCategoria, listarCategoriasAdmin } from "../../api/categorias.js";
import BotonEliminar from "../../components/admin/BotonEliminar.jsx";
import Campo from "../../components/admin/Campo.jsx";
import ModalAdmin from "../../components/admin/ModalAdmin.jsx";
import { Aviso, EstadoVacio } from "../../components/Estados.jsx";
import { useToast } from "../../context/Toast.jsx";
import { useApi } from "../../hooks/useApi.js";
import { cuerpoCategoria, errorParaCampos, etiquetaActivo, motivoNoEliminarCategoria, validarCategoria } from "../../lib/validacionAdmin.js";
import "./AdminTablas.css";

/** Pestaña del panel (se registra sola en Panel.jsx). */
export const pestana = { ruta: "categorias", etiqueta: "Categorías", orden: 40 };

const vacio = { nombre: "", descripcion: "", orden: "", activo: true };
const desdeCategoria = (c) => ({ nombre: c.nombre, descripcion: c.descripcion ?? "", orden: String(c.orden), activo: c.activo });

/** Crear, renombrar y eliminar categorías (T4-33). Solo ADMIN. */
export default function CategoriasAdmin() {
  const toast = useToast();
  const { datos, error, cargando, reintentar } = useApi((signal) => listarCategoriasAdmin({ signal }), []);
  const [formulario, setFormulario] = useState(null); // { categoria? } | null
  const [trabajando, setTrabajando] = useState(false);
  const [errorAccion, setErrorAccion] = useState(null);
  const categorias = datos ?? [];

  async function guardar(cuerpo) {
    const editando = formulario?.categoria;
    if (editando) await actualizarCategoria(editando.id, cuerpo); else await crearCategoria(cuerpo);
    setFormulario(null);
    toast(editando ? `Categoría «${cuerpo.nombre}» actualizada.` : `Categoría «${cuerpo.nombre}» creada.`);
    reintentar();
  }

  async function ejecutar(accion, mensaje) {
    setTrabajando(true); setErrorAccion(null);
    try { await accion(); toast(mensaje); reintentar(); } catch (e) { setErrorAccion(e); reintentar(); } finally { setTrabajando(false); }
  }
  const alternar = (c) => ejecutar(() => actualizarCategoria(c.id, { ...cuerpoCategoria(desdeCategoria(c)), activo: !c.activo }),
    c.activo ? `«${c.nombre}» desactivada: ya no se ve en el menú.` : `«${c.nombre}» activada de nuevo.`);
  const quitar = (c) => ejecutar(() => eliminarCategoria(c.id), `Categoría «${c.nombre}» eliminada.`);

  return (
    <>
      <header className="admin-topbar">
        <div><p>CATÁLOGO</p><h1>Categorías</h1></div>
        <div className="admin-actions"><button className="primary" disabled={!datos} onClick={() => setFormulario({})}>+ Nueva categoría</button></div>
      </header>

      {cargando && !datos && <p className="detail-note" role="status">Cargando categorías…</p>}
      {error && <Aviso titulo={error.esProhibido ? "Solo el administrador gestiona las categorías" : "No pudimos cargar las categorías"} accion={<button className="notice-button" onClick={reintentar}>Reintentar</button>}>{error.message}</Aviso>}
      {errorAccion && <Aviso titulo="No se pudo completar la acción" accion={<button className="notice-button" onClick={() => setErrorAccion(null)}>Entendido</button>}>{errorAccion.message}</Aviso>}
      {datos && categorias.length === 0 && <EstadoVacio simbolo="CAT" titulo="Todavía no hay categorías">Crea la primera para organizar el menú.</EstadoVacio>}

      {categorias.length > 0 && (
        <div className="adm-scroll">
          <table className="adm-tabla">
            <caption>Las categorías con productos no se pueden eliminar: desactívalas para ocultarlas del menú.</caption>
            <thead><tr><th>Nombre</th><th>Orden</th><th>Productos</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              {categorias.map((c) => (
                <tr key={c.id}>
                  <td data-etiqueta="Nombre"><strong>{c.nombre}</strong>{c.descripcion && <small className="adm-ayuda" style={{ display: "block" }}>{c.descripcion}</small>}</td>
                  <td data-etiqueta="Orden" className="num">{c.orden}</td>
                  <td data-etiqueta="Productos" className="num">{c.total_productos}</td>
                  <td data-etiqueta="Estado"><span className={`adm-etiqueta ${c.activo ? "on" : "off"}`}>{etiquetaActivo(c.activo)}</span></td>
                  <td data-etiqueta="Acciones">
                    <div className="adm-acciones">
                      <button onClick={() => setFormulario({ categoria: c })} disabled={trabajando} aria-label={`Editar ${c.nombre}`}>Editar</button>
                      <button onClick={() => alternar(c)} disabled={trabajando} aria-label={`${c.activo ? "Desactivar" : "Activar"} ${c.nombre}`}>{c.activo ? "Desactivar" : "Activar"}</button>
                      <BotonEliminar nombre={c.nombre} motivo={motivoNoEliminarCategoria(c)} ocupado={trabajando} onConfirmar={() => quitar(c)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {formulario && <FormularioCategoria categoria={formulario.categoria} categorias={categorias} onCancelar={() => setFormulario(null)} onGuardar={guardar} />}
    </>
  );
}

function FormularioCategoria({ categoria, categorias, onCancelar, onGuardar }) {
  const [form, setForm] = useState(categoria ? desdeCategoria(categoria) : vacio);
  const [intentado, setIntentado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorServidor, setErrorServidor] = useState(null);
  const { valido, errores } = validarCategoria(form, categorias, categoria?.id ?? null);
  const delServidor = errorParaCampos(errorServidor, "nombre");
  const mostrar = { ...(intentado ? errores : {}), ...delServidor.campos };
  const cambiar = (parche) => { setErrorServidor(null); setForm((f) => ({ ...f, ...parche })); };

  async function enviar(e) {
    e.preventDefault();
    setIntentado(true);
    if (!valido) { document.querySelector(".form-modal .invalid")?.focus(); return; }
    setGuardando(true);
    try { await onGuardar(cuerpoCategoria(form)); } catch (err) { setErrorServidor(err); setGuardando(false); }
  }

  return (
    <ModalAdmin titulo={categoria ? `Editar «${categoria.nombre}»` : "Nueva categoría"} etiqueta="CATEGORÍA" onCerrar={onCancelar} ocupado={guardando}>
      <form onSubmit={enviar} noValidate>
        <Campo etiqueta="Nombre *" error={mostrar.nombre}>{(p) => <input {...p} value={form.nombre} maxLength={100} onChange={(e) => cambiar({ nombre: e.target.value })} />}</Campo>
        <Campo etiqueta="Descripción (opcional)" error={mostrar.descripcion}>{(p) => <input {...p} value={form.descripcion} maxLength={500} onChange={(e) => cambiar({ descripcion: e.target.value })} />}</Campo>
        <Campo etiqueta="Orden en el menú" ayuda="De 0 a 999; las más bajas salen primero." error={mostrar.orden}>{(p) => <input {...p} inputMode="numeric" value={form.orden} onChange={(e) => cambiar({ orden: e.target.value })} />}</Campo>
        <label className="adm-check"><input type="checkbox" checked={form.activo} onChange={(e) => cambiar({ activo: e.target.checked })} /> Activa (se ve en el menú)</label>
        {delServidor.general && <Aviso titulo="No se guardó">{delServidor.general}</Aviso>}
        <div className="adm-form-acciones">
          <button type="submit" className="primary" disabled={guardando}>{guardando ? "Guardando…" : categoria ? "Guardar cambios" : "Crear categoría"}</button>
          <button type="button" onClick={onCancelar} disabled={guardando}>Cancelar</button>
        </div>
      </form>
    </ModalAdmin>
  );
}
