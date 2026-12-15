import { useEffect, useId, useRef, useState } from "react";

/** «Eliminar» con segundo paso y motivo visible cuando está deshabilitado (T4-30).
 *  - `motivo`: si viene, el botón queda deshabilitado y el texto aparece JUNTO al botón (no solo en un `title`).
 *  - Primer clic: pasa a «¿Seguro? Eliminar» durante 5 s (o «Cancelar»). Segundo clic: llama a `onConfirmar`. */
export default function BotonEliminar({ nombre, motivo = null, onConfirmar, ocupado = false, segundos = 5 }) {
  const [seguro, setSeguro] = useState(false);
  const temporizador = useRef(null);
  const idMotivo = useId();
  useEffect(() => () => clearTimeout(temporizador.current), []);
  const pedir = () => { setSeguro(true); clearTimeout(temporizador.current); temporizador.current = setTimeout(() => setSeguro(false), segundos * 1000); };
  const cancelar = () => { clearTimeout(temporizador.current); setSeguro(false); };
  const confirmar = () => { cancelar(); onConfirmar(); };
  if (motivo) {
    return (
      <span className="adm-eliminar">
        <button type="button" disabled aria-describedby={idMotivo} aria-label={`Eliminar ${nombre}`}>Eliminar</button>
        <small id={idMotivo} className="adm-motivo">{motivo}</small>
      </span>
    );
  }
  return seguro ? (
    <span className="adm-eliminar" role="group" aria-label={`Confirmar eliminar ${nombre}`}>
      <button type="button" className="peligro" onClick={confirmar} disabled={ocupado}>¿Seguro? Eliminar</button>
      <button type="button" onClick={cancelar}>Cancelar</button>
    </span>
  ) : (
    <span className="adm-eliminar"><button type="button" onClick={pedir} disabled={ocupado} aria-label={`Eliminar ${nombre}`}>Eliminar</button></span>
  );
}
