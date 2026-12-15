import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useEstimacionEnvio } from "../hooks/useEstimacionEnvio.js";
import { TEXTOS, datosFueraDeCobertura, textoKm } from "../lib/envio.js";
import { precio } from "../lib/formato.js";
import "./EnvioPorDireccion.css";

const MapaPunto = lazy(() => import("./MapaPunto.jsx"));
const CON_MAPA = ["resultado", "fuera", "noEncontrada", "noDisponible", "otraCiudad"];

/** Cálculo del envío a partir de la dirección (T4-29, diseño T4-27). Solo Pamplona. Informa al checkout con `onCambio`:
 *  { listo, costo, km, zona, estado }. El cliente nunca elige una tarifa: si la dirección no se encuentra o el servicio
 *  falla, marca su casa en el mapa y el servidor calcula la distancia y el costo. */
export default function EnvioPorDireccion({ direccion, onCambio, onRecoger, estimar }) {
  const est = useEstimacionEnvio({ direccion, activo: true, estimar });
  const [mapaVisible, setMapaVisible] = useState(false);

  const info = useMemo(() => {
    if (est.estado === "resultado") return { listo: true, costo: Number(est.resultado.costo_envio), km: Number(est.resultado.distancia_km), zona: est.resultado.zona.nombre, estado: "resultado" };
    return { listo: false, costo: 0, km: null, zona: null, estado: est.estado };
  }, [est.estado, est.resultado]);
  useEffect(() => { onCambio(info); }, [info.listo, info.costo, info.km, info.zona, info.estado]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (CON_MAPA.includes(est.estado)) setMapaVisible(true);
    else if (est.estado === "escribiendo") setMapaVisible(false);
  }, [est.estado]);

  const fuera = est.estado === "fuera" ? datosFueraDeCobertura(est.error) : null;
  const punto = est.resultado ? [est.resultado.latitud, est.resultado.longitud].filter((n) => typeof n === "number") : [];

  return (
    <div className="envio-dir" aria-live="polite">
      {est.estado === "escribiendo" && (
        <div className="envio-fila"><span className="envio-ayuda">{TEXTOS.ayuda}</span>
          <button type="button" className="envio-boton" disabled={!est.puedeCalcular} onClick={est.calcular}>Calcular envío</button></div>
      )}

      {est.estado === "calculando" && <p className="envio-calculando" role="status"><i className="payment-spinner" /> {TEXTOS.calculando}</p>}

      {est.estado === "resultado" && (
        <div className="envio-resultado" role="status">
          <strong>Estás a {textoKm(est.resultado.distancia_km)} km · {est.resultado.zona.nombre}</strong>
          <span>Envío {precio(est.resultado.costo_envio)}</span>
          <small>{est.resultado.origen === "mapa" ? "Calculado con el punto que marcaste en el mapa." : `Dirección encontrada: ${est.resultado.direccion_encontrada}`}</small>
        </div>
      )}

      {fuera && (
        <div className="inline-notice warning" role="status">
          <strong>{TEXTOS.fuera(fuera.km, fuera.maximo).titulo}</strong>
          <span>{TEXTOS.fuera(fuera.km, fuera.maximo).detalle}</span>
          {onRecoger && <div className="notice-actions"><button type="button" className="notice-button" onClick={onRecoger}>Recoger en el local</button></div>}
        </div>
      )}

      {est.estado === "otraCiudad" && (
        <div className="inline-notice warning" role="status"><strong>{TEXTOS.otraCiudad.titulo}</strong><span>{TEXTOS.otraCiudad.detalle}</span></div>
      )}

      {est.estado === "noEncontrada" && (
        <div className="inline-notice warning" role="status"><strong>{TEXTOS.noEncontrada.titulo}</strong><span>{est.error?.message || TEXTOS.noEncontrada.detalle}</span></div>
      )}

      {est.estado === "noDisponible" && (
        <div className="inline-notice warning" role="status"><strong>{TEXTOS.noDisponible.titulo}</strong><span>{TEXTOS.noDisponible.detalle}</span></div>
      )}

      {mapaVisible && (
        <div className="envio-mapa">
          <small className="envio-ayuda">{TEXTOS.mapa}</small>
          <Suspense fallback={<p className="envio-calculando" role="status">Cargando el mapa…</p>}>
            <MapaPunto punto={punto.length === 2 ? punto : null} onPunto={est.calcularPunto} etiqueta="Mapa para marcar tu dirección en Pamplona" />
          </Suspense>
        </div>
      )}
    </div>
  );
}
