/** Lógica pura del asistente guiado (T3-08, HU-08/HU-09). Textos y reglas del documento
 *  «Flujo conversacional del asistente» y «Tarjetas de recomendación» (diseño, Sprint 3).
 *  Sin React ni red: el diálogo y el cálculo local de recomendaciones se prueban solos. */
import { precio } from "./formato.js";

export const TELEFONO = "+57 601 555 0198";
export const MAX_PERSONAS = 50;

export const TEXTOS = {
  saludo: "Hola, soy el asistente de PizzaSmart. Te ayudo a elegir pizzas disponibles según tus gustos. Primero: ¿qué ingredientes sí quieres? (por ejemplo: queso, chorizo)",
  p2: "Perfecto. ¿Qué ingredientes no quieres? Escríbelos o elige Ninguno.",
  p3: "Anotado. ¿Cuál es tu presupuesto total en pesos colombianos? (por ejemplo: 60000). El domicilio se cobra aparte.",
  p4: "Presupuesto anotado. ¿Para cuántas personas es el pedido?",
  negativo: "El presupuesto no puede ser negativo. Corrígelo e indícame un valor mayor que cero.",
  cero: "Necesito un número mayor que cero para el presupuesto, por ejemplo 60000.",
  rango: "Indícame un solo valor: el máximo que quieres gastar.",
  noEntendi: "No entendí tu respuesta. Dime un ingrediente que te guste o quieras evitar, o elige una opción.",
  conflicto: "Mencionaste ese ingrediente en las dos respuestas. ¿Lo quieres o no?",
  personasInvalidas: "Indícame un número de personas válido, de 1 en adelante.",
  grupoGrande: `Para grupos de más de ${MAX_PERSONAS} personas escríbenos al ${TELEFONO} y armamos tu pedido.`,
  sinResultados: "No encontré pizzas con esas preferencias. ¿Quieres ajustar tus respuestas?",
  presupuestoInsuficiente: (personas, total, presupuesto) =>
    `Con esas preferencias, la opción más económica para ${personas} ${personas === 1 ? "persona" : "personas"} cuesta ${precio(total)}, por encima de tu presupuesto de ${precio(presupuesto)}. ¿Quieres ajustar tus respuestas?`,
  sinVentas: "Aún no hay pedidos entregados, así que son destacados de la casa; no afirmamos cuáles son las más populares.",
  exito: (n) => (n === 1 ? "Esta es la opción que mejor encaja con lo que me contaste:" : "Estas son las opciones que mejor encajan con lo que me contaste:"),
};

export const RAPIDAS = {
  p1: ["Chorizo", "Queso", "Vegetales", "Picante", "Sin preferencia"],
  p2: ["Chorizo", "Champiñones", "Picante", "Ninguno"],
  p3: ["$ 40.000", "$ 60.000", "$ 100.000"],
  p4: ["1", "2", "4", "6"],
};

export const sinTildes = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Grupos de sinónimos: lo que el cliente dice -> palabras que aparecen en los ingredientes del catálogo. */
const GRUPOS = {
  queso: ["queso", "mozzarella", "mozarela", "parmesano", "gorgonzola", "provolone", "fior di latte"],
  chorizo: ["chorizo", "pamplonica"],
  vegetales: ["vegetal", "champinon", "pimenton", "pimiento", "cebolla", "aceituna", "esparrago", "rucula", "tomate", "albahaca"],
  champinones: ["champinon", "hongo"],
  picante: ["picante", "jalapeno", "aji"],
  jamon: ["jamon", "serrano"],
  salami: ["salami"],
  tomate: ["tomate"],
  cebolla: ["cebolla"],
  aceitunas: ["aceituna"],
};
const ETIQUETA_GRUPO = { champinones: "champiñones", jamon: "jamón", vegetales: "vegetales" };
export const nombreGrupo = (k) => ETIQUETA_GRUPO[k] ?? k;

const RUIDO = /\b(si|sí|quiero|no|sin|con|que|lleve|llevar|me|gusta|gustan|los|las|el|la|un|una|unos|unas|de|tambien|ingredientes?|pizza|pizzas|por favor|porfa)\b/g;

const SIN_FILTRO = /^(ninguno|ninguna|nada|ningun ingrediente|sin preferencia|no tengo preferencia|cualquiera|me da igual)$/;

/** "Sí quiero queso y chorizo" -> ["queso", "chorizo"]. "Ninguno" / "Sin preferencia" -> []. */
export function terminosDe(texto) {
  const limpio = sinTildes(texto);
  if (SIN_FILTRO.test(limpio)) return [];
  return limpio.replace(RUIDO, " ").split(/[,;]|\sy\s|\se\s|\so\s/).map((t) => t.replace(/\s+/g, " ").trim()).filter(Boolean);
}

/** "Sí quiero queso y chorizo" -> {ok:true, claves:["queso","chorizo"], patrones:{...}}.
 *  "Sin preferencia" / "Ninguno" -> lista vacía válida. "hola" -> {ok:false, motivo:"no_entendi"}. */
export function interpretarIngredientes(texto, ingredientesCatalogo = []) {
  const limpio = sinTildes(texto);
  if (!limpio) return { ok: false, motivo: "no_entendi" };
  if (SIN_FILTRO.test(limpio)) return { ok: true, claves: [], patrones: {} };
  const trozos = terminosDe(texto);
  const claves = [];
  const patrones = {};
  for (const t of trozos) {
    const clave = Object.keys(GRUPOS).find((k) => t.includes(k) || GRUPOS[k].some((w) => t.includes(w)));
    if (clave) { if (!claves.includes(clave)) { claves.push(clave); patrones[clave] = GRUPOS[clave]; } continue; }
    const hit = t.length >= 3 && ingredientesCatalogo.map(sinTildes).some((n) => n.includes(t) || t.includes(n));
    if (hit && !claves.includes(t)) { claves.push(t); patrones[t] = [t]; }
  }
  return claves.length ? { ok: true, claves, patrones } : { ok: false, motivo: "no_entendi" };
}

/** Acepta 60000, 60.000, $60.000, 60 mil, 60mil, 60k. Rechaza negativos, cero, texto y rangos. */
export function interpretarPresupuesto(texto) {
  const t = sinTildes(texto).replace(/\$|cop|pesos?/g, "").trim();
  if (/^\d[\d.,\s]*(mil|k)?\s*(-|a|hasta)\s*\$?\d/.test(t) && /\d\s*(-|a|hasta)\s*\d/.test(t)) return { ok: false, motivo: "rango" };
  if (/^-/.test(t)) return /\d/.test(t) ? { ok: false, motivo: "negativo" } : { ok: false, motivo: "cero" };
  const m = t.match(/^(\d+(?:[.,\s]\d{3})*|\d+(?:[.,]\d+)?)\s*(mil|k)?$/);
  if (!m) return { ok: false, motivo: "cero" };
  let n;
  if (m[2]) n = Number(m[1].replace(",", ".").replace(/\s/g, "")) * 1000;
  else n = Number(m[1].replace(/[.,\s]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return { ok: false, motivo: "cero" };
  return { ok: true, valor: Math.round(n) };
}

/** Entero de 1 a 50. Más de 50 deriva a atención telefónica. */
export function interpretarPersonas(texto) {
  const t = sinTildes(texto).replace(/\b(personas?|somos|para|gente)\b/g, "").trim();
  if (!/^\d+$/.test(t)) return { ok: false, motivo: "invalido" };
  const n = Number(t);
  if (n < 1) return { ok: false, motivo: "invalido" };
  if (n > MAX_PERSONAS) return { ok: false, motivo: "grupo_grande" };
  return { ok: true, valor: n };
}

/** Personas que come cada tamaño (supuesto de negocio; el servidor puede tener el suyo). */
export const CAPACIDAD = { personal: 1, mediana: 2, familiar: 4 };
const capacidad = (nombreVariante) => CAPACIDAD[sinTildes(nombreVariante)] ?? 2;

const lleva = (producto, patrones) => (producto.ingredientes ?? []).some((i) => patrones.some((p) => sinTildes(typeof i === "string" ? i : i.nombre).includes(p)));

/** Mejor combinación de un producto para `personas`: la más barata que alcanza (n pizzas del mismo tamaño). */
export function mejorOpcion(producto, personas) {
  const activas = (producto.variantes ?? []).filter((v) => v.activo !== false);
  const opciones = activas.map((v) => {
    const cantidad = Math.ceil(personas / capacidad(v.nombre));
    return { variante: v, cantidad, total: v.precio_total * cantidad };
  });
  // Entre totales iguales o casi iguales se prefiere menos desperdicio: primero total, luego menos pizzas.
  return opciones.sort((a, b) => a.total - b.total || a.cantidad - b.cantidad)[0] ?? null;
}

/** Recomendación local (respaldo mientras backend no publique T3-13). Devuelve el mismo formato que el contrato. */
export function recomendarLocal({ productos, incluir, excluir, presupuesto, personas }) {
  const disponibles = productos.filter((p) => p.disponible !== false && p.activo !== false);
  const candidatos = disponibles
    .filter((p) => !Object.values(excluir.patrones).some((pat) => lleva(p, pat)))
    .map((p) => ({ p, aciertos: incluir.claves.filter((k) => lleva(p, incluir.patrones[k])), opcion: mejorOpcion(p, personas) }))
    .filter((c) => c.opcion && (incluir.claves.length === 0 || c.aciertos.length > 0));

  if (!candidatos.length) return { sugerencias: [], causa: "SIN_COINCIDENCIAS", opcion_mas_economica: null, aviso: null };

  const dentro = candidatos.filter((c) => c.opcion.total <= presupuesto);
  if (!dentro.length) {
    const barata = candidatos.reduce((a, b) => (a.opcion.total <= b.opcion.total ? a : b));
    return { sugerencias: [], causa: "PRESUPUESTO_INSUFICIENTE", opcion_mas_economica: { total: barata.opcion.total, personas }, aviso: null };
  }
  dentro.sort((a, b) => b.aciertos.length - a.aciertos.length || a.opcion.total - b.opcion.total);
  const sugerencias = dentro.slice(0, 3).map(({ p, aciertos, opcion }) => ({
    producto_id: p.id, variante_id: opcion.variante.id, nombre: p.nombre, variante: opcion.variante.nombre,
    precio: opcion.variante.precio_total, cantidad: opcion.cantidad, total: opcion.total,
    etiqueta: "Destacado de la casa", imagen_url: p.imagen_url ?? null,
    motivo: motivo({ aciertos, excluir, personas, opcion, presupuesto }),
  }));
  return { sugerencias, causa: null, opcion_mas_economica: null, aviso: TEXTOS.sinVentas };
}

function motivo({ aciertos, excluir, personas, opcion, presupuesto }) {
  const partes = [];
  if (aciertos.length) partes.push(`Lleva ${aciertos.map(nombreGrupo).join(" y ")}`);
  if (excluir.claves.length) partes.push(`sin ${excluir.claves.map(nombreGrupo).join(" ni ")}`);
  const tam = opcion.cantidad === 1
    ? `tamaño ${opcion.variante.nombre.toLowerCase()} para ${personas} ${personas === 1 ? "persona" : "personas"}`
    : `${opcion.cantidad} pizzas ${opcion.variante.nombre.toLowerCase()} para ${personas} personas (${precio(opcion.total)})`;
  partes.push(tam);
  partes.push(`dentro de tu presupuesto de ${precio(presupuesto)}`);
  const f = partes.join(", ");
  return f.charAt(0).toUpperCase() + f.slice(1) + ".";
}

/** Conflicto: un ingrediente en «sí quiero» y en «no quiero». */
export const ingredienteEnConflicto = (si, no) => si.claves.find((k) => no.claves.includes(k)) ?? null;

/** Paso del chat al que pertenece cada campo del contrato (T3-13). */
export const PASO_DE_CAMPO = { ingredientes_si: 0, ingredientes_no: 1, presupuesto: 2, personas: 3 };

/** Quita de una respuesta libre los ingredientes en conflicto («queso y chorizo» sin «queso» -> ["chorizo"]). */
export function sinIngredientes(texto, ingredientes = []) {
  const quitar = ingredientes.map(sinTildes);
  return String(texto).split(/,|;|\sy\s|\se\s/i).map((t) => t.trim()).filter((t) => t && !quitar.some((q) => sinTildes(t).includes(q) || q.includes(sinTildes(t))));
}

/** Respaldo cuando POST /recomendaciones no existe (404/405, p. ej. modo demo): mismas entradas y la MISMA forma
 *  de salida que el contrato de T3-13, para que la pantalla tenga un solo camino. Devuelve {respuesta} o {error:{campo,mensaje,ingredientes?}}. */
export function consultaLocal({ productos, si, no, presupuesto, personas }) {
  const vocab = productos.flatMap((p) => (p.ingredientes ?? []).map((i) => (typeof i === "string" ? i : i.nombre)));
  const rs = interpretarIngredientes(si, vocab);
  if (!rs.ok) return { error: { campo: "ingredientes_si", mensaje: TEXTOS.noEntendi } };
  const rn = interpretarIngredientes(no, vocab);
  if (!rn.ok) return { error: { campo: "ingredientes_no", mensaje: TEXTOS.noEntendi } };
  const k = ingredienteEnConflicto(rs, rn);
  if (k) return { error: { campo: "ingredientes_no", mensaje: TEXTOS.conflicto, ingredientes: [k] } };
  const rp = interpretarPresupuesto(presupuesto);
  if (!rp.ok) return { error: { campo: "presupuesto", mensaje: TEXTOS[rp.motivo] } };
  const rq = interpretarPersonas(personas);
  if (!rq.ok) return { error: { campo: "personas", mensaje: rq.motivo === "grupo_grande" ? TEXTOS.grupoGrande : TEXTOS.personasInvalidas } };

  const r = recomendarLocal({ productos, incluir: rs, excluir: rn, presupuesto: rp.valor, personas: rq.valor });
  const recomendaciones = r.sugerencias.map((s) => ({ producto_id: s.producto_id, nombre: s.nombre, imagen_url: s.imagen_url, variante_id: s.variante_id,
    tamano: s.variante, precio_unitario: s.precio, cantidad: s.cantidad, total: s.total, etiqueta: s.etiqueta, razon: s.motivo }));
  const mensaje = recomendaciones.length ? TEXTOS.exito(recomendaciones.length)
    : r.causa === "PRESUPUESTO_INSUFICIENTE" ? TEXTOS.presupuestoInsuficiente(rq.valor, r.opcion_mas_economica.total, rp.valor) : TEXTOS.sinResultados;
  return { respuesta: { mensaje, nota: r.aviso, recomendaciones, precio_minimo: r.opcion_mas_economica?.total ?? null, no_reconocidos: [] } };
}
