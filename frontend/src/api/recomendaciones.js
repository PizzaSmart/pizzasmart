/** Recomendaciones del asistente (T3-08, HU-08/HU-09). Endpoint de backend: T3-13.
 *  Contrato real: docs/contratos/api_sprint3_recomendaciones.md (público; manda ingredientes_si, ingredientes_no,
 *  presupuesto y personas tal como los escribió la persona). Si la ruta no existe (404/405, p. ej. modo demo)
 *  el asistente calcula con el catálogo público (lib/asistente.js, consultaLocal). */
import { pedirJson } from "./cliente.js";
import { obtenerProducto, obtenerProductos } from "./catalogo.js";

export const pedirRecomendaciones = (consulta, opts = {}) =>
  pedirJson("/recomendaciones", { ...opts, metodo: "POST", cuerpo: consulta });

/** Catálogo completo con ingredientes y variantes (para el cálculo local). */
export async function cargarCatalogoCompleto(opts = {}) {
  const lista = await obtenerProductos(undefined, opts);
  return Promise.all(lista.map((p) => obtenerProducto(p.id, opts)));
}
