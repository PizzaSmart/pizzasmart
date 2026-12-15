import { useEffect, useRef, useState } from "react";
import { actualizarZona, crearZona, listarZonasAdmin } from "../../api/envioAdmin.js";
import Campo from "../../components/admin/Campo.jsx";
import { Aviso, EstadoVacio } from "../../components/Estados.jsx";
import { useToast } from "../../context/Toast.jsx";
import { useApi } from "../../hooks/useApi.js";
import { filaDesdeZona, filaNueva, filasCambiadas, guardarFilas, validarFilas } from "../../lib/zonasAdmin.js";
import { errorParaCampos } from "../../lib/validacionAdmin.js";
import "./AdminTablas.css";

/** Pestaña del panel (se registra sola en Panel.jsx). */
export const pestana = { ruta: "envio", etiqueta: "Costo de envío", orden: 30 };

/** Zonas y tarifas de domicilio (T4-31). Solo ADMIN. Lista editable + «Guardar cambios»; el cálculo de envío por dirección usa estas mismas zonas. */
export default function ZonasAdmin() {
  const toast = useToast();
  const { datos, error, cargando, reintentar } = useApi((signal) => listarZonasAdmin({ signal }), []);
  const [filas, setFilas] = useState([]);
  const [originales, setOriginales] = useState([]);
  const [intentado, setIntentado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [erroresServidor, setErroresServidor] = useState({}); // { clave: ErrorApi }
  const [exito, setExito] = useState("");

  const conservar = useRef([]); // filas que no se pudieron guardar: tras recargar se vuelven a poner con lo que escribió la persona

  useEffect(() => {
    if (!datos) return;
    const f = datos.map(filaDesdeZona);
    setOriginales(f);
    const pendientes = conservar.current;
    conservar.current = [];
    setFilas([...f.map((o) => pendientes.find((p) => p.id === o.id) ?? o), ...pendientes.filter((p) => p.id === null)]);
  }, [datos]);

  const errores = validarFilas(filas);
  const cambiadas = filasCambiadas(filas, originales);
  const hayErrores = Object.keys(errores).length > 0;
  const cambiar = (clave, parche) => { setExito(""); setErroresServidor((e) => ({ ...e, [clave]: undefined })); setFilas((fs) => fs.map((f) => (f.clave === clave ? { ...f, ...parche } : f))); };
  const agregar = () => setFilas((fs) => [...fs, filaNueva(Math.max(0, ...fs.map((f) => Number(f.km_max) || 0)))]);
  const quitarNueva = (clave) => setFilas((fs) => fs.filter((f) => f.clave !== clave));

  async function guardar() {
    setIntentado(true);
    setExito("");
    if (hayErrores) { document.querySelector(".panel-shell .adm-zona .invalid")?.focus(); return; }
    if (!cambiadas.length) return;
    setGuardando(true);
    const { guardadas, fallos } = await guardarFilas(cambiadas, { crear: crearZona, actualizar: actualizarZona });
    setGuardando(false);
    setErroresServidor(fallos);
    conservar.current = cambiadas.filter((f) => fallos[f.clave]);
    if (Object.keys(fallos).length === 0) {
      setExito(`Cambios guardados (${guardadas.length}). El cálculo de envío ya usa estas tarifas.`);
      toast("Zonas de envío guardadas. Los pedidos nuevos usan estas tarifas.");
      setIntentado(false);
    }
    reintentar();
  }

  return (
    <>
      <header className="admin-topbar">
        <div><p>ENVÍOS</p><h1>Costo de envío por zona</h1></div>
        <div className="admin-actions"><button onClick={reintentar} disabled={cargando || guardando}>{cargando ? "Cargando…" : "Recargar"}</button></div>
      </header>
      <p className="detail-note">Cada zona cubre desde el km de inicio (sin incluirlo) hasta el km final (incluido). Las zonas activas no pueden cruzarse. Los cambios solo afectan a pedidos nuevos.</p>

      {cargando && !datos && <p className="detail-note" role="status">Cargando zonas…</p>}
      {error && <Aviso titulo={error.esProhibido ? "Solo el administrador gestiona los envíos" : "No pudimos cargar las zonas"} accion={<button className="notice-button" onClick={reintentar}>Reintentar</button>}>{error.message}</Aviso>}
      {exito && <Aviso titulo="Guardado" tono="info">{exito}</Aviso>}
      {intentado && hayErrores && <Aviso titulo="Revisa las zonas marcadas" role="alert">No se guardó nada: corrige los campos en rojo.</Aviso>}

      {datos && filas.length === 0 && <EstadoVacio simbolo="KM" titulo="Todavía no hay zonas">Agrega la primera zona para cobrar domicilio.</EstadoVacio>}

      <div className="adm-zonas">
        {filas.map((f, i) => {
          const e = intentado || f.id !== null ? (errores[f.clave] ?? {}) : {};
          const delServidor = errorParaCampos(erroresServidor[f.clave], "nombre");
          const mostrar = { ...(intentado ? e : {}), ...delServidor.campos };
          return (
            <fieldset key={f.clave} className="adm-zona" disabled={guardando}>
              <legend>{f.id === null ? "Zona nueva" : f.nombre || `Zona ${i + 1}`}{f.tiene_pedidos && <span className="adm-etiqueta"> con pedidos</span>}</legend>
              <Campo etiqueta="Nombre" error={mostrar.nombre}>{(p) => <input {...p} value={f.nombre} onChange={(ev) => cambiar(f.clave, { nombre: ev.target.value })} maxLength={60} />}</Campo>
              <Campo etiqueta="Km desde" error={mostrar.km_min}>{(p) => <input {...p} inputMode="decimal" value={f.km_min} onChange={(ev) => cambiar(f.clave, { km_min: ev.target.value })} />}</Campo>
              <Campo etiqueta="Km hasta" error={mostrar.km_max}>{(p) => <input {...p} inputMode="decimal" value={f.km_max} onChange={(ev) => cambiar(f.clave, { km_max: ev.target.value })} />}</Campo>
              <Campo etiqueta="Tarifa (COP)" error={mostrar.precio}>{(p) => <input {...p} inputMode="numeric" value={f.precio} onChange={(ev) => cambiar(f.clave, { precio: ev.target.value })} />}</Campo>
              <label className="adm-check"><input type="checkbox" checked={f.activo} onChange={(ev) => cambiar(f.clave, { activo: ev.target.checked })} /> Activa (se usa para calcular el envío)</label>
              {delServidor.general && <small className="adm-error" role="alert">{delServidor.general}</small>}
              {f.id === null && <button type="button" onClick={() => quitarNueva(f.clave)}>Quitar zona nueva</button>}
            </fieldset>
          );
        })}
      </div>

      {datos && (
        <div className="adm-barra">
          <button type="button" onClick={agregar} disabled={guardando}>+ Agregar zona</button>
          <button type="button" className="primary" onClick={guardar} disabled={guardando || (!cambiadas.length && !intentado)}>{guardando ? "Guardando…" : `Guardar cambios${cambiadas.length ? ` (${cambiadas.length})` : ""}`}</button>
          {!cambiadas.length && <small className="adm-ayuda">No hay cambios por guardar.</small>}
        </div>
      )}
    </>
  );
}
