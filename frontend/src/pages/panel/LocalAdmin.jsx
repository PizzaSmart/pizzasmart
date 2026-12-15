import { lazy, Suspense, useEffect, useState } from "react";
import { buscarDireccionLocal, guardarLocal, verLocal } from "../../api/envioAdmin.js";
import Campo from "../../components/admin/Campo.jsx";
import { Aviso } from "../../components/Estados.jsx";
import { useToast } from "../../context/Toast.jsx";
import { useApi } from "../../hooks/useApi.js";
import { NOMBRE_CIUDAD, dentroDeCiudad } from "../../lib/ciudad.js";
import { errorParaCampos } from "../../lib/validacionAdmin.js";
import "./AdminTablas.css";

const MapaPunto = lazy(() => import("../../components/MapaPunto.jsx"));

/** Pestaña del panel (se registra sola en Panel.jsx). */
export const pestana = { ruta: "local", etiqueta: "Local", orden: 35 };

const VACIO = { nombre: "", direccion: "", latitud: null, longitud: null };

/** Dirección y ubicación del local (T4-31). Es el punto desde el que se miden las distancias de los domicilios.
 *  Solo ADMIN. Se escribe la dirección, se busca en el mapa y se ajusta el pin; el servidor exige que sea en Pamplona. */
export default function LocalAdmin() {
  const toast = useToast();
  const { datos, error, cargando, reintentar } = useApi((signal) => verLocal({ signal }), []);
  const [form, setForm] = useState(VACIO);
  const [intentado, setIntentado] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [avisoBusqueda, setAvisoBusqueda] = useState("");
  const [errorServidor, setErrorServidor] = useState(null);

  useEffect(() => { if (datos) setForm({ nombre: datos.nombre, direccion: datos.direccion, latitud: datos.latitud, longitud: datos.longitud }); }, [datos]);

  const sinLocal = error?.esNoEncontrado; // todavía no hay ubicación: se muestra el formulario vacío
  const cambiar = (parche) => { setErrorServidor(null); setAvisoBusqueda(""); setForm((f) => ({ ...f, ...parche })); };
  const punto = form.latitud != null && form.longitud != null ? [form.latitud, form.longitud] : null;

  const errores = {};
  if (!form.nombre.trim()) errores.nombre = "Escribe el nombre del local.";
  if (form.direccion.trim().length < 5) errores.direccion = "Escribe la dirección (mínimo 5 caracteres).";
  if (!punto) errores.punto = "Busca la dirección o toca el mapa para marcar el local.";
  else if (!dentroDeCiudad(form.latitud, form.longitud)) errores.punto = `El punto debe estar en ${NOMBRE_CIUDAD}.`;
  const mostrar = intentado ? errores : {};
  const delServidor = errorParaCampos(errorServidor);

  async function buscar() {
    if (form.direccion.trim().length < 5) { setIntentado(true); return; }
    setBuscando(true); setAvisoBusqueda(""); setErrorServidor(null);
    try {
      const r = await buscarDireccionLocal(form.direccion.trim());
      setForm((f) => ({ ...f, latitud: r.latitud, longitud: r.longitud }));
      setAvisoBusqueda("Encontrada. Si el pin no está justo en la puerta, arrástralo.");
    } catch (e) { setAvisoBusqueda(e.message); }
    finally { setBuscando(false); }
  }

  async function guardar(ev) {
    ev.preventDefault();
    setIntentado(true);
    if (Object.keys(errores).length) return;
    setGuardando(true); setErrorServidor(null);
    try {
      await guardarLocal({ nombre: form.nombre.trim(), direccion: form.direccion.trim(), latitud: form.latitud, longitud: form.longitud });
      toast?.("Ubicación del local guardada.");
      reintentar();
    } catch (e) { setErrorServidor(e); }
    finally { setGuardando(false); }
  }

  return (
    <>
      <header className="admin-topbar">
        <div><p>ENVÍOS</p><h1>Ubicación del local</h1></div>
      </header>
      <p className="detail-note">Desde este punto se mide la distancia de cada domicilio. Solo se acepta un lugar de {NOMBRE_CIUDAD}.</p>

      {cargando && !datos && <p className="detail-note" role="status">Cargando la ubicación…</p>}
      {error && !sinLocal && <Aviso titulo="No pudimos cargar la ubicación" accion={<button className="notice-button" onClick={reintentar}>Reintentar</button>}>{error.message}</Aviso>}
      {sinLocal && <Aviso tono="info" titulo="Aún no hay ubicación del local">Escribe la dirección, búscala en el mapa y guarda.</Aviso>}

      {(datos || sinLocal) && (
        <form onSubmit={guardar} noValidate className="adm-form-local">
          <Campo etiqueta="Nombre del local *" error={mostrar.nombre}>{(p) => <input {...p} value={form.nombre} maxLength={80} onChange={(e) => cambiar({ nombre: e.target.value })} />}</Campo>
          <Campo etiqueta="Dirección *" ayuda={`Calle, número y barrio en ${NOMBRE_CIUDAD}.`} error={mostrar.direccion}>
            {(p) => <input {...p} value={form.direccion} maxLength={200} onChange={(e) => cambiar({ direccion: e.target.value })} />}
          </Campo>
          <div className="adm-form-acciones">
            <button type="button" onClick={buscar} disabled={buscando}>{buscando ? "Buscando…" : "Buscar en el mapa"}</button>
          </div>
          {avisoBusqueda && <p className="adm-ayuda" role="status">{avisoBusqueda}</p>}

          <div className="adm-campo">
            <span className="adm-etiqueta-fija"><b>Punto en el mapa *</b></span>
            <Suspense fallback={<p role="status">Cargando el mapa…</p>}>
              <MapaPunto punto={punto} onPunto={(latitud, longitud) => cambiar({ latitud, longitud })} etiqueta="Mapa para marcar la ubicación del local" />
            </Suspense>
            {punto && <small className="adm-ayuda">Latitud {form.latitud.toFixed(6)} · Longitud {form.longitud.toFixed(6)}</small>}
            {mostrar.punto && <small className="adm-error" role="alert">{mostrar.punto}</small>}
          </div>

          {(delServidor.general || Object.keys(delServidor.campos).length > 0) && (
            <Aviso titulo="No se guardó">{delServidor.general ?? Object.values(delServidor.campos).join(" ")}</Aviso>
          )}
          <div className="adm-form-acciones">
            <button type="submit" className="primary" disabled={guardando}>{guardando ? "Guardando…" : "Guardar ubicación"}</button>
          </div>
        </form>
      )}
    </>
  );
}
