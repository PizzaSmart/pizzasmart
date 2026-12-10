import { useState } from "react";
import { actualizarCupon, crearCupon, eliminarCupon, listarCupones } from "../../api/cupones.js";
import { Aviso, EstadoVacio } from "../../components/Estados.jsx";
import { useToast } from "../../context/Toast.jsx";
import { useApi } from "../../hooks/useApi.js";

const VACIO = { codigo: "", porcentaje: "" };
const porcentajeValido = (v) => /^\d{1,3}$/.test(String(v).trim()) && Number(v) >= 1 && Number(v) <= 100;

export function validarFormCupon({ codigo, porcentaje }) {
  const errores = {};
  if (!/^[A-Z0-9_-]{3,30}$/.test(codigo.trim().toUpperCase())) errores.codigo = "Usa de 3 a 30 letras o números, sin espacios ni tildes.";
  if (!porcentajeValido(porcentaje)) errores.porcentaje = "Indica un descuento entero entre 1 y 100.";
  return errores;
}

/** Cupones de descuento (solo ADMIN): crear, cambiar el porcentaje, activar/desactivar y eliminar los que nadie usó. */
export default function CuponesAdmin() {
  const toast = useToast();
  const { datos, error, cargando, reintentar } = useApi((signal) => listarCupones({ signal }), []);
  const [form, setForm] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [edicion, setEdicion] = useState(null); // {id, porcentaje}
  const [aEliminar, setAEliminar] = useState(null);
  const [errorAccion, setErrorAccion] = useState("");
  const [trabajando, setTrabajando] = useState(false);

  /** Ejecuta una acción, avisa y recarga. Devuelve true si salió bien. */
  async function ejecutar(accion, mensaje) {
    setTrabajando(true);
    setErrorAccion("");
    try {
      await accion();
      toast(mensaje);
      reintentar();
      return true;
    } catch (e) {
      setErrorAccion(e.message);
      return false;
    } finally { setTrabajando(false); }
  }

  async function crear(e) {
    e.preventDefault();
    const fallos = validarFormCupon(form);
    setErrores(fallos);
    if (Object.keys(fallos).length) return;
    const codigo = form.codigo.trim().toUpperCase();
    if (await ejecutar(() => crearCupon({ codigo, porcentaje: Number(form.porcentaje), activo: true }), `Cupón ${codigo} creado. Los clientes ya pueden usarlo.`)) setForm(VACIO);
  }

  async function guardarPorcentaje(c) {
    if (!porcentajeValido(edicion.porcentaje)) { setErrorAccion("Indica un descuento entero entre 1 y 100."); return; }
    if (await ejecutar(() => actualizarCupon(c.id, { porcentaje: Number(edicion.porcentaje) }), `${c.codigo} ahora descuenta el ${Number(edicion.porcentaje)}%.`)) setEdicion(null);
  }

  async function eliminar() {
    const c = aEliminar;
    await ejecutar(() => eliminarCupon(c.id), `Cupón ${c.codigo} eliminado.`);
    setAEliminar(null);
  }

  return (
    <>
      <header className="admin-topbar"><div><p>PROMOCIONES</p><h1>Cupones</h1></div></header>

      <form className="coupon-form" onSubmit={crear} noValidate aria-label="Nuevo cupón">
        <label>Código
          <input value={form.codigo} maxLength={30} placeholder="VERANO20" autoCapitalize="characters" autoComplete="off" aria-invalid={Boolean(errores.codigo)}
            onChange={(e) => setForm((f) => ({ ...f, codigo: e.target.value.toUpperCase() }))} />
          {errores.codigo && <em>{errores.codigo}</em>}
        </label>
        <label>Descuento (%)
          <input type="number" min="1" max="100" step="1" inputMode="numeric" value={form.porcentaje} placeholder="20" aria-invalid={Boolean(errores.porcentaje)}
            onChange={(e) => setForm((f) => ({ ...f, porcentaje: e.target.value }))} />
          {errores.porcentaje && <em>{errores.porcentaje}</em>}
        </label>
        <button type="submit" disabled={trabajando}>+ Agregar cupón</button>
      </form>

      {errorAccion && <Aviso titulo="No se pudo completar la acción" accion={<button className="notice-button" onClick={() => setErrorAccion("")}>Entendido</button>}>{errorAccion}</Aviso>}
      {error && (
        <Aviso titulo={error.esProhibido ? "Solo el administrador puede gestionar cupones" : "No pudimos cargar los cupones"}
          accion={<button className="notice-button" onClick={reintentar}>Reintentar</button>}>{error.message}</Aviso>
      )}
      {cargando && !datos && <p className="detail-note" role="status">Cargando cupones…</p>}
      {datos?.length === 0 && <EstadoVacio simbolo="%" titulo="Aún no hay cupones">Crea el primero con el formulario de arriba.</EstadoVacio>}

      {datos?.length > 0 && (
        <ul className="coupon-list" aria-label="Lista de cupones">
          {datos.map((c) => (
            <li key={c.id}>
              <div className="coupon-info">
                <strong>{c.codigo}</strong>
                <small>{c.usos === 1 ? "1 pedido" : `${c.usos} pedidos`}</small>
              </div>
              {edicion?.id === c.id
                ? <input type="number" min="1" max="100" value={edicion.porcentaje} aria-label={`Descuento de ${c.codigo}`} onChange={(e) => setEdicion({ id: c.id, porcentaje: e.target.value })} />
                : <b>{c.porcentaje}%</b>}
              <span className={c.activo ? "status" : "status off"}>{c.activo ? "Activo" : "Inactivo"}</span>
              <span className="row-actions">
                {edicion?.id === c.id ? (
                  <>
                    <button disabled={trabajando} onClick={() => guardarPorcentaje(c)} aria-label={`Guardar ${c.codigo}`}>Guardar</button>
                    <button disabled={trabajando} onClick={() => setEdicion(null)}>Cancelar</button>
                  </>
                ) : (
                  <>
                    <button disabled={trabajando} onClick={() => setEdicion({ id: c.id, porcentaje: String(c.porcentaje) })} aria-label={`Editar ${c.codigo}`}>Editar</button>
                    <button disabled={trabajando} aria-label={`${c.activo ? "Desactivar" : "Activar"} ${c.codigo}`}
                      onClick={() => ejecutar(() => actualizarCupon(c.id, { activo: !c.activo }), `Cupón ${c.codigo} ${c.activo ? "desactivado" : "activado"}.`)}>
                      {c.activo ? "Desactivar" : "Activar"}
                    </button>
                    {c.usos === 0 && <button className="danger" disabled={trabajando} onClick={() => setAEliminar(c)} aria-label={`Eliminar ${c.codigo}`}>Eliminar</button>}
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {aEliminar && (
        <div className="login-overlay visible" onClick={() => setAEliminar(null)}>
          <div className="login-modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="eliminar-cupon" onClick={(e) => e.stopPropagation()}>
            <div className="confirm-icon">!</div>
            <h2 id="eliminar-cupon">¿Eliminar {aEliminar.codigo}?</h2>
            <p>Los clientes ya no podrán usarlo. Esta acción no se puede deshacer.</p>
            <div className="form-actions">
              <button onClick={() => setAEliminar(null)}>Conservar</button>
              <button className="primary danger" disabled={trabajando} onClick={eliminar}>Eliminar cupón</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
