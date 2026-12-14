/** IA generativa del chat (T4-14). POST /asistente/mensaje es público y opcional: si responde 503 (sin clave
 *  o el proveedor falló), 404/405 (servidor sin la ruta, modo demo) o no hay red, el chat contesta con sus reglas. */
import { pedirJson } from "./cliente.js";

export const preguntarIa = ({ mensaje, paso }, opts = {}) =>
  pedirJson("/asistente/mensaje", { ...opts, metodo: "POST", cuerpo: { mensaje, paso } });

/** ¿Vale la pena volver a intentar con la IA en esta conversación después de este error? */
export const iaSigueDisponible = (e) => !(e?.status === 503 || e?.status === 404 || e?.status === 405);
