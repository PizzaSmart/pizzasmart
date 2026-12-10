/** Recomendaciones del asistente (T3-08, HU-08/HU-09). Endpoint de backend: T3-13 y T3-14.
 *  Contrato: docs/contratos/api_recomendaciones.md. El chat trabaja con las respuestas tal como las escribió la
 *  persona; aquí se traducen a lo que pide la API (gustos, evitar, presupuesto, personas) y su respuesta, a lo que
 *  pinta el chat. Si la ruta no existe (404/405, p. ej. modo demo) el asistente calcula con el catálogo público
 *  (lib/asistente.js, consultaLocal). */
import { ErrorApi, pedirJson } from "./cliente.js";
import { obtenerProducto, obtenerProductos } from "./catalogo.js";
import { TEXTOS, interpretarPersonas, interpretarPresupuesto, sinTildes, terminosDe } from "../lib/asistente.js";

/** Nombre del campo en la API -> pregunta del chat (lib/asistente.js, PASO_DE_CAMPO). */
const CAMPO_DEL_CHAT = { gustos: "ingredientes_si", evitar: "ingredientes_no", presupuesto: "presupuesto", personas: "personas" };
/** Palabras que la API unifica con otro nombre: si hay conflicto, también se buscan en lo que escribió la persona. */
const SINONIMOS = { vegetales: ["verdura"] };

const PRESUPUESTO_MAXIMO = "El presupuesto máximo es $ 10.000.000. Indícame un valor menor.";

const invalido = (campo, mensaje) => new ErrorApi(mensaje, { status: 422, codigo: "DATOS_INVALIDOS", detalles: [{ campo, mensaje }] });

/** Respuestas del chat -> cuerpo de POST /recomendaciones. Lanza un 422 con el mensaje del asistente si no se entienden. */
export function aPeticion({ ingredientes_si = [], ingredientes_no = [], presupuesto, personas }) {
  const p = interpretarPresupuesto(presupuesto);
  if (!p.ok) throw invalido("presupuesto", TEXTOS[p.motivo]);
  const n = interpretarPersonas(personas);
  if (!n.ok) throw invalido("personas", n.motivo === "grupo_grande" ? TEXTOS.grupoGrande : TEXTOS.personasInvalidas);
  return { gustos: ingredientes_si.flatMap(terminosDe), evitar: ingredientes_no.flatMap(terminosDe), presupuesto: p.valor, personas: n.valor };
}

/** Tarjeta de la API -> tarjeta del chat. Con varios tamaños («1 Familiar + 1 Mediana») se muestra el total. */
function aTarjeta(t) {
  const [primera] = t.lineas;
  const base = { producto_id: t.producto_id, variante_id: primera.variante_id, nombre: t.nombre, imagen_url: t.imagen_url,
    total: t.total, etiqueta: t.etiqueta, razon: t.motivo };
  return t.lineas.length === 1
    ? { ...base, tamano: primera.nombre, cantidad: primera.cantidad, precio_unitario: primera.precio_unitario }
    : { ...base, tamano: t.lineas.map((l) => `${l.cantidad} ${l.nombre}`).join(" + "), cantidad: 1, precio_unitario: t.total };
}

/** Respuesta de la API -> forma que pinta el chat. */
export const aRespuesta = (r) => ({
  mensaje: r.mensaje, nota: r.aviso, no_reconocidos: r.no_reconocidos ?? [],
  recomendaciones: (r.recomendaciones ?? []).map(aTarjeta),
  alternativas: (r.alternativas ?? []).map(aTarjeta),
});

/** Error 422 de la API -> detalles con los campos del chat, para volver a la pregunta correcta. */
function aErrorDelChat(e) {
  if (e.status !== 422) return e;
  const repetidos = e.detalles.filter((d) => d.ingrediente).map((d) => d.ingrediente);
  const detalles = repetidos.length
    ? [{ campo: "ingredientes_no", mensaje: e.message, ingredientes: repetidos.flatMap((i) => [i, ...(SINONIMOS[sinTildes(i)] ?? [])]) }]
    : e.detalles.map((d) => {
        const campo = Object.keys(CAMPO_DEL_CHAT).find((c) => String(d.campo ?? "").includes(c));
        if (!campo) return d;
        // Los mensajes automáticos de validación vienen en inglés: se cambian por uno del asistente.
        const generico = /^(Input|Value|List|String)\b/.test(d.mensaje ?? "");
        return { ...d, campo: CAMPO_DEL_CHAT[campo], mensaje: generico ? (campo === "presupuesto" ? PRESUPUESTO_MAXIMO : TEXTOS.noEntendi) : d.mensaje };
      });
  return new ErrorApi(e.message, { status: e.status, codigo: e.codigo, detalles });
}

export async function pedirRecomendaciones(consulta, opts = {}) {
  const cuerpo = aPeticion(consulta);
  try {
    return aRespuesta(await pedirJson("/recomendaciones", { ...opts, metodo: "POST", cuerpo }));
  } catch (e) {
    throw e instanceof ErrorApi ? aErrorDelChat(e) : e;
  }
}

/** Catálogo completo con ingredientes y variantes (para el cálculo local). */
export async function cargarCatalogoCompleto(opts = {}) {
  const lista = await obtenerProductos(undefined, opts);
  return Promise.all(lista.map((p) => obtenerProducto(p.id, opts)));
}
