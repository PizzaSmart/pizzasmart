import { useId } from "react";

/** Campo de formulario con su etiqueta, ayuda y mensaje de error junto al campo (T4-30).
 *  Uso: <Campo etiqueta="Nombre" error={errores.nombre}>{(p) => <input {...p} value=… />}</Campo>
 *  `p` trae id, aria-invalid y aria-describedby para que el lector de pantalla lea el error con el campo. */
export default function Campo({ etiqueta, error, ayuda, children, className = "" }) {
  const id = useId();
  const idMensaje = `${id}-msg`;
  const props = { id, "aria-invalid": error ? "true" : undefined, "aria-describedby": error || ayuda ? idMensaje : undefined, className: error ? "invalid" : undefined };
  return (
    <div className={`adm-campo ${className}`.trim()}>
      <label htmlFor={id}>{etiqueta}</label>
      {children(props)}
      {error ? <small id={idMensaje} className="adm-error" role="alert">{error}</small> : ayuda ? <small id={idMensaje} className="adm-ayuda">{ayuda}</small> : null}
    </div>
  );
}
