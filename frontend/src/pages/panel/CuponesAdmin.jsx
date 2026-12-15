import { useState } from "react";
import { cambiarCupon, crearCupon, eliminarCupon, listarCuponesAdmin } from "../../api/cupones.js";
import BotonEliminar from "../../components/admin/BotonEliminar.jsx";
import Campo from "../../components/admin/Campo.jsx";
import ModalAdmin from "../../components/admin/ModalAdmin.jsx";
import { Aviso, EstadoVacio } from "../../components/Estados.jsx";
import { useToast } from "../../context/Toast.jsx";
import { useApi } from "../../hooks/useApi.js";
import { cuerpoCupon, errorParaCampos, etiquetaActivo, motivoNoEliminarCupon, validarCupon } from "../../lib/validacionAdmin.js";
import "./AdminTablas.css";

/** Pestaña del panel (se registra sola en Panel.jsx). */
export const pestana = { ruta: "cupones", etiqueta: "Cupones", orden: 50 };

/** Listar, crear, activar y eliminar cupones (T4-35). Solo ADMIN. */
export default function CuponesAdmin() {
  const toast = useToast();
  const { datos, error, cargando, reintentar } = useApi((signal) => listarCuponesAdmin({ signal }), []);
  const [creando, setCreando] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  const [errorAccion, setErrorAccion] = useState(null);
  const cupones = datos ?? [];

  async function crear(cuerpo) {
    await crearCupon(cuerpo);
    setCreando(false);
    toast(`Cupón ${cuerpo.codigo} creado: ${cuerpo.porcentaje}% de descuento.`);
    reintentar();
  }
  async function ejecutar(accion, mensaje) {
    setTrabajando(true); setErrorAccion(null);
    try { await accion(); toast(mensaje); } catch (e) { setErrorAccion(e); } finally { setTrabajando(false); reintentar(); }
  }
  const alternar = (c) => ejecutar(() => cambiarCupon(c.id, { activo: !c.activo }), c.activo ? `Cupón ${c.codigo} desactivado: ya no se acepta.` : `Cupón ${c.codigo} activado.`);
  const quitar = (c) => ejecutar(() => eliminarCupon(c.id), `Cupón ${c.codigo} eliminado.`);

  return (
    <>
      <header className="admin-topbar">
        <div><p>PROMOCIONES</p><h1>Cupones de descuento</h1></div>
        <div className="admin-actions"><button className="primary" disabled={!datos} onClick={() => setCreando(true)}>+ Crear cupón</button></div>
      </header>

      {cargando && !datos && <p className="detail-note" role="status">Cargando cupones…</p>}
      {error && <Aviso titulo={error.esProhibido ? "Solo el administrador gestiona los cupones" : "No pudimos cargar los cupones"} accion={<button className="notice-button" onClick={reintentar}>Reintentar</button>}>{error.message}</Aviso>}
      {errorAccion && <Aviso titulo="No se pudo completar la acción" accion={<button className="notice-button" onClick={() => setErrorAccion(null)}>Entendido</button>}>{errorAccion.message}</Aviso>}
      {datos && cupones.length === 0 && <EstadoVacio simbolo="%" titulo="Todavía no hay cupones">Crea el primero para ofrecer descuentos.</EstadoVacio>}

      {cupones.length > 0 && (
        <div className="adm-scroll">
          <table className="adm-tabla">
            <caption>Un cupón usado en pedidos no se elimina: se desactiva y los pedidos viejos conservan su descuento.</caption>
            <thead><tr><th>Código</th><th>Descuento</th><th>Estado</th><th>Veces usado</th><th>Acciones</th></tr></thead>
            <tbody>
              {cupones.map((c) => (
                <tr key={c.id}>
                  <td data-etiqueta="Código"><strong>{c.codigo}</strong></td>
                  <td data-etiqueta="Descuento" className="num">{c.porcentaje} %</td>
                  <td data-etiqueta="Estado"><span className={`adm-etiqueta ${c.activo ? "on" : "off"}`}>{etiquetaActivo(c.activo)}</span></td>
                  <td data-etiqueta="Veces usado" className="num">{c.veces_usado}</td>
                  <td data-etiqueta="Acciones">
                    <div className="adm-acciones">
                      <button onClick={() => alternar(c)} disabled={trabajando} aria-label={`${c.activo ? "Desactivar" : "Activar"} ${c.codigo}`}>{c.activo ? "Desactivar" : "Activar"}</button>
                      <BotonEliminar nombre={c.codigo} motivo={motivoNoEliminarCupon(c)} ocupado={trabajando} onConfirmar={() => quitar(c)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {creando && <FormularioCupon cupones={cupones} onCancelar={() => setCreando(false)} onGuardar={crear} />}
    </>
  );
}

function FormularioCupon({ cupones, onCancelar, onGuardar }) {
  const [form, setForm] = useState({ codigo: "", porcentaje: "", activo: true });
  const [intentado, setIntentado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorServidor, setErrorServidor] = useState(null);
  const { valido, errores } = validarCupon(form, cupones);
  const delServidor = errorParaCampos(errorServidor, "codigo");
  const mostrar = { ...(intentado ? errores : {}), ...delServidor.campos };
  const cambiar = (parche) => { setErrorServidor(null); setForm((f) => ({ ...f, ...parche })); };

  async function enviar(e) {
    e.preventDefault();
    setIntentado(true);
    if (!valido) { document.querySelector(".form-modal .invalid")?.focus(); return; }
    setGuardando(true);
    try { await onGuardar(cuerpoCupon(form)); } catch (err) { setErrorServidor(err); setGuardando(false); }
  }

  return (
    <ModalAdmin titulo="Crear cupón" etiqueta="NUEVO CUPÓN" onCerrar={onCancelar} ocupado={guardando}>
      <form onSubmit={enviar} noValidate>
        <Campo etiqueta="Código *" ayuda="De 3 a 30 caracteres; se guarda en mayúsculas." error={mostrar.codigo}>{(p) => <input {...p} value={form.codigo} maxLength={30} autoCapitalize="characters" onChange={(e) => cambiar({ codigo: e.target.value })} />}</Campo>
        <Campo etiqueta="Descuento (%) *" error={mostrar.porcentaje}>{(p) => <input {...p} inputMode="numeric" value={form.porcentaje} onChange={(e) => cambiar({ porcentaje: e.target.value })} />}</Campo>
        <label className="adm-check"><input type="checkbox" checked={form.activo} onChange={(e) => cambiar({ activo: e.target.checked })} /> Activo (se acepta en el checkout)</label>
        {delServidor.general && <Aviso titulo="No se guardó">{delServidor.general}</Aviso>}
        <div className="adm-form-acciones">
          <button type="submit" className="primary" disabled={guardando}>{guardando ? "Creando…" : "Crear cupón"}</button>
          <button type="button" onClick={onCancelar} disabled={guardando}>Cancelar</button>
        </div>
      </form>
    </ModalAdmin>
  );
}
