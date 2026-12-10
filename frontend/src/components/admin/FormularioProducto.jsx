import { useEffect, useRef, useState } from "react";
import { erroresDelServidor, formDesdeProducto, formVacio, payloadProducto, prepararImagen, validarProducto, varianteVacia } from "../../lib/productoAdmin.js";

/** Formulario de crear/editar producto (diseño T3-03). Valida antes de enviar (T3-06) y muestra los
 *  errores del servidor (422/409) sin cerrar el formulario ni perder lo escrito. */
export default function FormularioProducto({ producto, categorias, onCancelar, onGuardar }) {
  const editando = Boolean(producto);
  const [form, setForm] = useState(() => (producto ? formDesdeProducto(producto) : formVacio(categorias)));
  const [intentado, setIntentado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorServidor, setErrorServidor] = useState(null);
  const [errorImagen, setErrorImagen] = useState("");
  const refNombre = useRef(null);

  const { valido, errores } = validarProducto(form);
  const delServidor = erroresDelServidor(errorServidor?.detalles);

  useEffect(() => {
    const f = (e) => e.key === "Escape" && !guardando && onCancelar();
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, [guardando, onCancelar]);
  useEffect(() => { refNombre.current?.focus(); }, []);

  const cambiar = (parche) => setForm((f) => ({ ...f, ...parche }));
  const cambiarVariante = (i, parche) => setForm((f) => ({ ...f, variantes: f.variantes.map((v, j) => (j === i ? { ...v, ...parche } : v)) }));

  async function elegirImagen(e) {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;
    setErrorImagen("");
    try { cambiar({ imagen_url: await prepararImagen(archivo) }); } catch (err) { setErrorImagen(err.message); }
  }

  async function enviar(e) {
    e.preventDefault();
    setIntentado(true);
    setErrorServidor(null);
    if (!valido) {
      document.querySelector(".form-modal .invalid")?.focus();
      return;
    }
    setGuardando(true);
    try { await onGuardar(payloadProducto(form)); } catch (err) { setErrorServidor(err); setGuardando(false); }
  }

  const ver = intentado;
  return (
    <div className="login-overlay visible" onClick={() => !guardando && onCancelar()}>
      <form className="login-modal form-modal" role="dialog" aria-modal="true" aria-labelledby="form-producto-titulo"
        onClick={(e) => e.stopPropagation()} onSubmit={enviar} noValidate>
        <button type="button" className="login-close" onClick={onCancelar} disabled={guardando} aria-label="Cerrar">×</button>
        <p className="eyebrow">{editando ? "EDITAR PRODUCTO" : "NUEVO PRODUCTO"}</p>
        <h2 id="form-producto-titulo">{editando ? form.nombre || "Producto" : "Crear producto"}</h2>

        <div className="form-grid">
          <label>Nombre
            <input ref={refNombre} value={form.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} maxLength={120}
              className={ver && (errores.nombre || delServidor.nombre) ? "invalid" : ""} aria-invalid={ver && Boolean(errores.nombre)} />
            {ver && (errores.nombre || delServidor.nombre) && <em>{errores.nombre || delServidor.nombre}</em>}
          </label>
          <label>Categoría
            <select value={form.categoria_id} onChange={(e) => cambiar({ categoria_id: e.target.value })}
              className={ver && errores.categoria ? "invalid" : ""}>
              {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
            {ver && errores.categoria && <em>{errores.categoria}</em>}
          </label>
        </div>

        <div className="form-full image-field">
          <span className="image-label">Imagen del producto</span>
          <div className="image-picker">
            {form.imagen_url ? <img src={form.imagen_url} alt="Vista previa del producto" /> : <div className="image-empty">Sin imagen</div>}
            <label className="image-upload">
              {form.imagen_url ? "Cambiar imagen" : "Subir imagen"}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={elegirImagen} />
            </label>
          </div>
          {errorImagen && <em className="variant-error">{errorImagen}</em>}
        </div>

        <label className="form-full">Descripción
          <textarea rows={2} value={form.descripcion} onChange={(e) => cambiar({ descripcion: e.target.value })} />
        </label>
        <label className="form-full">Ingredientes (separados por coma)
          <input value={form.ingredientes} onChange={(e) => cambiar({ ingredientes: e.target.value })} />
        </label>
        <label className="check-row">
          <input type="checkbox" checked={form.disponible} onChange={(e) => cambiar({ disponible: e.target.checked })} />
          Disponible para pedir hoy
        </label>

        <div className="variants-head">
          <strong>Variantes y precios</strong>
          <button type="button" onClick={() => setForm((f) => ({ ...f, variantes: [...f.variantes, varianteVacia()] }))}>+ Añadir variante</button>
        </div>
        {form.variantes.map((v, i) => (
          <div className="variant-row" key={v.clave}>
            <label>Tamaño
              <input value={v.nombre} onChange={(e) => cambiarVariante(i, { nombre: e.target.value })} />
            </label>
            <label>Detalle
              <input value={v.detalle} onChange={(e) => cambiarVariante(i, { detalle: e.target.value })} />
            </label>
            <label>Precio (COP)
              <input type="number" min="0" step="1" inputMode="numeric" value={v.precio} onChange={(e) => cambiarVariante(i, { precio: e.target.value })}
                className={ver && errores.variantes[i] ? "invalid" : ""} aria-invalid={ver && Boolean(errores.variantes[i])} />
            </label>
            <label className="check-row small">
              <input type="checkbox" checked={v.activa} onChange={(e) => cambiarVariante(i, { activa: e.target.checked })} />
              Activa
            </label>
            <button type="button" className="remove-variant" disabled={form.variantes.length === 1} aria-label={`Quitar variante ${v.nombre || i + 1}`}
              onClick={() => setForm((f) => ({ ...f, variantes: f.variantes.filter((_, j) => j !== i) }))}>×</button>
            {ver && errores.variantes[i] && <em className="variant-error">{errores.variantes[i]}</em>}
          </div>
        ))}
        {ver && errores.general && <div className="inline-notice error" role="alert"><span>{errores.general}</span></div>}

        {(ver && !valido) && (
          <div className="inline-notice error" role="alert"><span>No se guardó el producto. Corrige los campos marcados e inténtalo de nuevo.</span></div>
        )}
        {errorServidor && (
          <div className="inline-notice error" role="alert">
            <strong>{errorServidor.esRed ? "Sin conexión" : "El servidor no guardó el producto"}</strong>
            <span>{errorServidor.message}</span>
          </div>
        )}

        <div className="form-actions">
          <button type="button" onClick={onCancelar} disabled={guardando}>Cancelar</button>
          <button type="submit" className="primary" disabled={guardando}>{guardando ? "Guardando…" : editando ? "Guardar cambios" : "Crear producto"}</button>
        </div>
      </form>
    </div>
  );
}
