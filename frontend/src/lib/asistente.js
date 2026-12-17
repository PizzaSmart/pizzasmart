/** Lógica pura del asistente guiado (T3-08, HU-08/HU-09). Textos y reglas del documento
 *  «Flujo conversacional del asistente» y «Tarjetas de recomendación» (diseño, Sprint 3).
 *  Sin React ni red: el diálogo y el cálculo local de recomendaciones se prueban solos. */
import { HORA_CIERRE as CIERRE, HORA_APERTURA as APERTURA } from "./horario.js";
import { precio } from "./formato.js";

export const TELEFONO = "+57 601 555 0198";
export const MAX_PERSONAS = 50;
export const PRESUPUESTO_MAXIMO = 10_000_000; // el mismo tope que valida el servidor

export const TEXTOS = {
  saludo: "Hola, soy el asistente de PizzaSmart. Te ayudo a elegir pizzas disponibles según tus gustos. Primero: ¿qué ingredientes sí quieres? (por ejemplo: queso, chorizo)",
  p2: "Perfecto. ¿Qué ingredientes no quieres? Escríbelos o elige Ninguno.",
  p3: "Anotado. ¿Cuál es tu presupuesto total en pesos colombianos? (por ejemplo: 60000). El domicilio se cobra aparte.",
  p4: "Presupuesto anotado. ¿Para cuántas personas es el pedido?",
  negativo: "El presupuesto no puede ser negativo. Corrígelo e indícame un valor mayor que cero.",
  cero: "Necesito un número mayor que cero para el presupuesto, por ejemplo 60000.",
  rango: "Indícame un solo valor: el máximo que quieres gastar.",
  formato: "Escribe el presupuesto solo con números, por ejemplo 60000.",
  maximo: "El presupuesto máximo es $ 10.000.000. Indícame un valor menor, por ejemplo 60000.",
  noEntendi: "No entendí tu respuesta. Dime un ingrediente que te guste o quieras evitar, o elige una opción.",
  conflicto: "Mencionaste ese ingrediente en las dos respuestas. ¿Lo quieres o no?",
  personasInvalidas: "Indícame un número de personas válido, de 1 en adelante.",
  grupoGrande: `Para grupos de más de ${MAX_PERSONAS} personas escríbenos al ${TELEFONO} y armamos tu pedido.`,
  iaNoDisponible: "El asistente con IA no está disponible en este momento. Seguimos con las preguntas por defecto.",
  sinResultados: "No encontré pizzas con esas preferencias. ¿Quieres ajustar tus respuestas?",
  sinResultadosCercanas: "No encontré pizzas con esas preferencias, pero estas son las más cercanas: no llevan lo que no quieres y caben en tu presupuesto. ¿Quieres ajustar tus respuestas?",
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

/** Acepta 60000, 60.000, $60.000, 60 mil, 60mil, 60k y también dentro de una frase («Mi presupuesto es de 350.000»,
 *  «tengo 60 mil pesos»). Rechaza negativos, cero, texto sin número y rangos. */
export function interpretarPresupuesto(texto) {
  const t = sinTildes(texto).replace(/\$|\bcop\b|pesos?/g, "").trim();
  if (/^\d[\d.,\s]*(mil|k)?\s*(-|a|hasta)\s*\$?\d/.test(t) && /\d\s*(-|a|hasta)\s*\d/.test(t)) return { ok: false, motivo: "rango" };
  if (/\d\s*e\s*[+-]?\d/.test(t) && !/[a-df-z]/.test(t.replace(/\d\s*e\s*[+-]?\d/g, ""))) return { ok: false, motivo: "formato" }; // «1e9»
  if (/^-/.test(t)) return /\d/.test(t) ? { ok: false, motivo: "negativo" } : { ok: false, motivo: "cero" };
  let m = t.match(/^(\d+(?:[.,\s]\d{3})*|\d+(?:[.,]\d+)?)\s*(mil|k)?$/);
  if (!m) {
    // Frase con palabras: se toma la cantidad de dinero, sin contar «4 personas» o «2 pizzas».
    const cifras = [...t.matchAll(/(\d+(?:[.,]\d{3})*(?:[.,]\d+)?)\s*(mil|k)?(?![\d])(\s*(?:personas?|pizzas?|gente|amigos?))?/g)].filter((c) => !c[3]);
    if (cifras.length === 0) return { ok: false, motivo: "cero" };
    if (cifras.length > 1) return { ok: false, motivo: "rango" };
    if (/(^|\s)-\s*\d/.test(t)) return { ok: false, motivo: "negativo" };
    m = cifras[0];
  }
  let n;
  if (m[2]) n = Number(m[1].replace(",", ".").replace(/\s/g, "")) * 1000;
  else n = Number(m[1].replace(/[.,\s]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return { ok: false, motivo: "cero" };
  if (n > PRESUPUESTO_MAXIMO) return { ok: false, motivo: "maximo" };
  return { ok: true, valor: Math.round(n) };
}

/** Entero de 1 a 50. Más de 50 deriva a atención telefónica. */
export function interpretarPersonas(texto) {
  const t = sinTildes(texto).replace(/\b(personas?|somos|para|gente|de|en total|mi familia|familia|amigos|y yo|con)\b/g, "").replace(/\s+/g, " ").trim();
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

/* ---------------------------------------------------------------------------------------------
 * Alcance del asistente (T4-13). Antes de tomar un mensaje como respuesta de la pregunta en curso
 * se revisa si es otra cosa: la hora o la fecha (se responde), una duda de atención al cliente de
 * la pizzería (se responde con los datos del negocio) o un tema ajeno (se le pide al cliente que
 * hable del menú, sus pedidos o la atención de PizzaSmart). Nunca se inventa información: solo se
 * usan los datos fijos de abajo, que son los mismos del catálogo, el checkout y la base de datos.
 * ------------------------------------------------------------------------------------------- */
export const ZONA_HORARIA = "America/Bogota";
export { HORA_CIERRE, HORA_APERTURA } from "./horario.js"; // la misma que muestra la portada

export const NEGOCIO = {
  tamanos: "Manejamos tres tamaños: Personal (25 cm, para 1 persona), Mediana (33 cm, para 2) y Familiar (40 cm, para 4).",
  domicilio: "El domicilio cuesta según la distancia: $ 5.000 hasta 3 km, $ 7.500 hasta 6 km, $ 11.000 hasta 10 km y $ 15.000 hasta 15 km. Si recoges en el local, el envío es gratis.",
  pagos: "Puedes pagar con tarjeta, PSE, Nequi, Daviplata o en efectivo.",
  horario: `Atendemos todos los días de ${APERTURA} a ${CIERRE}, hora de Colombia.`,
  contacto: `Puedes llamarnos o escribirnos al ${TELEFONO}.`,
  menu: "En el menú están todas nuestras pizzas con sus ingredientes, tamaños y precios. Yo te ayudo a escoger según tus gustos, presupuesto y número de personas.",
  pedido: `Puedes ver el estado de tus pedidos en «Mis pedidos» con tu cuenta. Si algo salió mal con un pedido, llámanos al ${TELEFONO}.`,
  promociones: "Solo manejamos cupones de descuento: los escribes en el carrito al pagar y, si son válidos, ves el descuento. No tenemos descuentos por estudiantes ni promociones 2x1.",
  demora: `No manejamos un tiempo fijo de entrega: depende de cuántos pedidos tengamos y de la distancia. Cuando hagas tu pedido puedes seguir su estado en «Mis pedidos»; si necesitas un estimado, llámanos al ${TELEFONO}.`,
  queja: `Lamento no haberte ayudado como esperabas. Escríbeme tu pregunta de otra forma, pulsa «Empezar de nuevo» o llámanos al ${TELEFONO} y te atendemos.`,
  masvendidas: "Puedes ver las pizzas más vendidas con el botón «Ver las más vendidas» del chat, o en el menú.",
  identidad: "Soy el asistente virtual de PizzaSmart, una inteligencia artificial que te ayuda a elegir tu pizza y a resolver dudas sobre menú, pagos y domicilios. ¿Seguimos con tu pedido?",
};

export const TEXTOS_ALCANCE = {
  fueraDeTema: "Solo puedo ayudarte con temas de PizzaSmart: nuestro menú, ingredientes, tamaños, precios, domicilios, pagos y tus pedidos. Sigamos con tu pizza.",
  saludo: "¡Hola! Sigamos con tu pedido.",
  gracias: "¡Con gusto! Sigamos.",
  respeto: "Quiero ayudarte de la mejor manera, así que te pido que sigamos con respeto. Estoy aquí para ayudarte con tu pedido de PizzaSmart.",
};

/** Varias formas de decir lo mismo, para que el asistente no suene repetido. Todas son respetuosas y
 *  todas llevan de vuelta a la pizzería. La primera es la de referencia (la usan las pruebas). */
export const VARIANTES = {
  fuera_de_tema: [
    TEXTOS_ALCANCE.fueraDeTema,
    "Me encantaría ayudarte, pero ese tema se sale de lo que manejo. Yo te acompaño con el menú, los ingredientes, los precios, los domicilios y tus pedidos de PizzaSmart.",
    "Disculpa, en eso no te puedo ayudar: soy el asistente de PizzaSmart y estoy para que encuentres tu pizza ideal. ¿Seguimos?",
    "Qué buena pregunta, pero mi especialidad son las pizzas de PizzaSmart: menú, tamaños, precios, domicilios y pedidos. Volvamos a tu pedido.",
  ],
  saludo: [TEXTOS_ALCANCE.saludo, "¡Hola, qué gusto saludarte! Sigamos armando tu pedido.", "¡Buenas! Aquí sigo para ayudarte con tu pizza."],
  gracias: [TEXTOS_ALCANCE.gracias, "¡Con todo el gusto! Continuemos.", "¡A ti! Sigamos con tu pizza."],
  respeto: [TEXTOS_ALCANCE.respeto, "Entiendo que algo te pudo molestar; con gusto te ayudo si seguimos con respeto. ¿Continuamos con tu pedido?"],
};
export const elegir = (lista, azar = Math.random) => lista[Math.min(lista.length - 1, Math.floor(azar() * lista.length))];

/** La pregunta en curso, dicha otra vez después de una respuesta fuera del flujo. */
export const REPETIR_PREGUNTA = [
  "¿Qué ingredientes sí quieres? (por ejemplo: queso, chorizo)",
  "¿Qué ingredientes no quieres? Escríbelos o elige Ninguno.",
  "¿Cuál es tu presupuesto total en pesos colombianos? (por ejemplo: 60000)",
  "¿Para cuántas personas es el pedido?",
];
export const preguntaDelPaso = (paso) => REPETIR_PREGUNTA[paso] ?? "";

/** «11:03 p. m.» en la hora de Colombia. */
export function horaColombia(ahora = new Date()) {
  return new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: ZONA_HORARIA }).format(ahora);
}
/** true desde la hora de cierre hasta la medianoche (hora de Colombia). */
export function yaCerro(ahora = new Date()) {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: ZONA_HORARIA }).format(ahora).split(":").map(Number);
  const [hc, mc] = CIERRE.split(":").map(Number);
  return h * 60 + m >= hc * 60 + mc;
}

/** «domingo, 13 de diciembre de 2026» en la fecha de Colombia. */
export function fechaColombia(ahora = new Date()) {
  return new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: ZONA_HORARIA }).format(ahora);
}

/** Intenciones de atención al cliente, en orden: la primera que coincide gana. Se buscan sobre el texto sin tildes. */
const INTENCIONES = [
  ["horario", /\b(horario|a que hora (abren|cierran|atienden)|hasta que hora|estan abiertos|abren|cierran|atienden hoy)\b/], // antes que «hora»: «¿hasta qué hora atienden?»
  ["hora", /\b(que hora|que horas|horas son|hora es|la hora|hora tienes|me das la hora|dime la hora|hora actual)\b/],
  ["fecha", /\b(que dia es|que fecha|fecha de hoy|dia de hoy|en que dia)\b/],
  ["domicilio", /\b(domicilio|domicilios|envio|envios|delivery|a domicilio|cuanto cobran por (llevar|enviar)|recoger|cobertura)\b/],
  ["pagos", /\b(pago|pagos|pagar|nequi|daviplata|pse|tarjeta|efectivo|transferencia|medios? de pago)\b/],
  ["tamanos", /\b(tamano|tamanos|medida|medidas|centimetros|cm|porciones|cuantas personas (come|alcanza))\b/],
  ["queja", /\b(esto no sirve|no sirve|no funciona|no me entiendes|no entiendes|no me ayudas|no me sirve|pesimo|malisimo|que mal servicio)\b/],
  ["demora", /^(?!.*\b(mi|mis)\s+(pedido|pedidos|orden|pizza)\b).*\b(cuanto (se )?(demora|demoran|tarda|tardan)|tiempo de (entrega|espera|preparacion)|en cuanto tiempo llega)\b/],
  ["pedido", /\b(mi pedido|mis pedidos|mi orden|mi pizza (ya|esta|no)|estado del pedido|estado de mi|donde va|donde esta mi|como va (mi|el|la)|ya (salio|esta listo|esta lista|llego)|no ha llegado|no llego|cuanto (demora|tarda|falta)|cuando (llega|me llega)|pedido que hice|pedido ya hecho|reclamo|queja)\b/],
  ["masvendidas", /\b(mas|mejor)\s+(vendid|pedid|popular|compr)\w*|\bfavorit\w*/],
  ["promociones", /\b(promo|promocion|promociones|descuento|descuentos|cupon|cupones|codigo|oferta|ofertas)\b/],
  ["contacto", /\b(telefono|whatsapp|celular|llamar|numero de contacto|contacto|direccion del local|donde quedan|ubicacion)\b/],
  ["menu", /\b(menu|carta|que pizzas (hay|tienen|venden)|que venden|sabores|bebidas|gaseosa|postres?)\b/],
  ["gracias", /^((mil|muchas|muchisimas|un millon de) )?gracias\b|^te (lo )?agradezco\b|^(ok|listo|vale|perfecto)\s*,?\s*gracias/],
  ["saludo", /^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal)([\s,]+(buenas|buenos dias|buenas tardes|buenas noches|que tal|como estas|como vas|como te va))?[\s!.,]*$/],
  ["identidad", /\b(eres|sos) (una |un )?(ia|inteligencia artificial|robot|bot|humano|persona|real)\b|\bcomo te llamas\b|\bquien eres\b/],
];

/** Palabras que sí son del negocio: si aparecen, el mensaje se toma como respuesta al flujo. */
const VOCABULARIO_PIZZERIA = new Set([
  ...Object.keys(GRUPOS), ...Object.values(GRUPOS).flat(),
  "pepperoni", "peperoni", "pollo", "tocineta", "tocino", "carne", "carnes", "pina", "hawaiana", "maiz", "espinaca",
  "berenjena", "calabacin", "salsa", "bbq", "albahaca", "oregano", "ajo", "anchoa", "atun", "camaron", "mariscos",
  "verdura", "verduras", "vegetariana", "vegana", "masa", "borde", "pizza", "pizzas", "ninguno", "ninguna", "nada",
  "preferencia", "cualquiera", "igual", "carnivora", "mexicana", "napolitana", "margarita", "pamplona", "diablo",
]);
/** Verbos y palabras con los que se pregunta sin signos: «la pizza Navarra que trae», «qué ingredientes tiene la Diablo». */
const PREGUNTA_LIBRE = /\b(trae|traen|lleva|llevan|tiene|tienen|incluye|incluyen|viene|vienen|cuesta|cuestan|precio|precios|diferencia|diferencias|recomiendas|recomendarias|ingredientes de|de que es|de que esta hecha|como es|como son)\b/;
/** En los pasos de ingredientes: pedidos con tamaños, personas u ocasión no son una lista de ingredientes
 *  («algo para un niño», «y una familiar», «para una cena»). */
const PEDIDO_LIBRE = /\b(algo para|algo que|para (un|una|mi|mis|el|la|los|las|\d+)|somos|ninos?|nina|ninas|bebe|cumpleanos|fiesta|reunion|cena|almuerzo|pareja|amigos|familiar|familiares|mediana|medianas|personal|personales|barata|economica|grande|pequena)\b/;
const INTERROGATIVAS = /^(que|quien|quienes|cual|cuales|como|cuando|donde|por que|porque|para que|cuanto|cuantos|sabes|conoces|me puedes|puedes|podrias|dime|dame|cuentame|explicame|escribe|escribeme|hazme|ayudame|recomiendame|hablame|ensename|busca|buscame|traduce|opinas)\b/;
/** Temas que nunca son de la pizzería aunque el mensaje sea corto («te amo», «un poema»). */
const AJENOS = /\b(chiste|poema|cancion|pelicula|serie|futbol|partido|mundial|clima|tarea|examen|politica|presidente|elecciones|novela|te amo|te quiero|eres (una )?(ia|robot|humano)|capital de|receta)\b/;
/** Groserías: se contestan con respeto y se vuelve al pedido. */
const OFENSAS = /\b(idiota|estupido|estupida|imbecil|tonto|tonta|inutil|malparido|gonorrea|hijueputa|marica|pendejo|mierda|basura|no sirves|no sirve para nada)\b/;

const esRespuestaValida = (paso, t) => {
  if (paso === 2) return /\d|\b(mil|millon|pesos|plata|presupuesto|lo que sea|no se)\b/.test(t);
  if (paso === 3) return /\d|\b(uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|personas?|somos|solo yo|yo solo|pareja|para mi|mi novia|mi novio|familia|amigos|no se)\b/.test(t);
  return false;
};

/** Decide qué hacer con un mensaje del cliente en el paso `paso` (0 sí · 1 no · 2 presupuesto · 3 personas).
 *  Devuelve {tipo:"respuesta"} si es la respuesta a la pregunta en curso (el flujo sigue igual que antes),
 *  o {tipo, texto} con lo que debe contestar el asistente antes de repetir la pregunta. */
export function clasificarMensaje(texto, paso = 0, ahora = new Date(), azar = () => 0) {
  const crudo = String(texto ?? "").trim();
  const t = sinTildes(crudo).replace(/[¿?¡!]/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return { tipo: "respuesta" };
  // Presupuesto y personas: cualquier número es respuesta (los mensajes de error ya existen para valores malos).
  if (OFENSAS.test(t)) return { tipo: "respeto", texto: elegir(VARIANTES.respeto, azar) };
  const intencion = INTENCIONES.find(([, re]) => re.test(t))?.[0];
  const senalPregunta = /[?¿]/.test(crudo) || INTERROGATIVAS.test(t) || PREGUNTA_LIBRE.test(t);
  // «mil gracias», «hora actual», «tengo un código PIZZA10» llevan números o «mil» pero no son la respuesta del paso.
  const fuerte = ["hora", "fecha", "gracias", "saludo", "identidad", "masvendidas", "queja", "demora"].includes(intencion)
    || (intencion === "promociones" && /codigo|cupon/.test(t))
    || (Boolean(intencion) && senalPregunta); // «cuánto sale el envío a 5 km»: lleva un número pero es una pregunta
  if (!fuerte && !PREGUNTA_LIBRE.test(t) && esRespuestaValida(paso, t)) return { tipo: "respuesta" };
  if (intencion === "hora") return { tipo: "hora", texto: `Son las ${horaColombia(ahora)} (hora de Colombia). ${yaCerro(ahora) ? `Por hoy ya cerramos: atendemos de ${APERTURA} a ${CIERRE}.` : NEGOCIO.horario}` };
  if (intencion === "fecha") return { tipo: "fecha", texto: `Hoy es ${fechaColombia(ahora)}.` };
  if (intencion === "saludo") return { tipo: "saludo", texto: elegir(VARIANTES.saludo, azar) };
  if (intencion === "gracias") return { tipo: "gracias", texto: elegir(VARIANTES.gracias, azar) };
  const fuera = { tipo: "fuera_de_tema", texto: elegir(VARIANTES.fuera_de_tema, azar) };
  if (intencion === "identidad") return { tipo: "atencion", tema: "identidad", texto: NEGOCIO.identidad };
  if (AJENOS.test(t)) return fuera;
  if (intencion) return { tipo: "atencion", tema: intencion, texto: NEGOCIO[intencion] };

  const palabras = t.split(" ");
  const hablaDePizza = palabras.some((p) => VOCABULARIO_PIZZERIA.has(p) || VOCABULARIO_PIZZERIA.has(p.replace(/e?s$/, "")))
    || Object.values(GRUPOS).flat().some((w) => t.includes(w));
  // Pasos de ingredientes: una lista corta («chorizo y queso», «pepperoni») sigue siendo respuesta aunque el
  // ingrediente no esté en las listas; el servidor lo valida. Es fuera de tema si pregunta otra cosa o es largo sin nada de pizza.
  const pregunta = /[?¿]/.test(crudo) || INTERROGATIVAS.test(t) || PREGUNTA_LIBRE.test(t);
  if (paso <= 1) {
    // «¿cuál lleva más queso?»: es del negocio pero es una pregunta. Con IA (T4-14) se contesta; sin IA
    // se toma como respuesta del paso, como antes.
    if (PEDIDO_LIBRE.test(t)) return { tipo: "respuesta", pregunta: true };
    if (hablaDePizza) return pregunta ? { tipo: "respuesta", pregunta: true } : { tipo: "respuesta" };
    if (!pregunta && palabras.length <= 4) return { tipo: "respuesta" };
    return fuera;
  }
  // Presupuesto y personas sin números: si menciona pizza o ingredientes es una respuesta mal escrita (el flujo
  // ya tiene su mensaje de corrección); cualquier otra cosa es fuera de tema.
  if (hablaDePizza && pregunta) return { tipo: "respuesta", pregunta: true };
  // «mucho», «lo que sea»: una palabra o dos sin pregunta es una respuesta mal escrita; el flujo pide el número (sin gastar IA).
  if (!pregunta && palabras.length <= 3) return { tipo: "respuesta" };
  return hablaDePizza ? { tipo: "respuesta" } : fuera;
}

/** Tipos de mensaje que contesta la IA generativa cuando está disponible (T4-14). La hora, la fecha, los
 *  saludos, los agradecimientos y los llamados al respeto siempre los contestan las reglas: son exactos e inmediatos. */
export const usaIa = (c) => !esPreguntaDePedido(c) && !["identidad", "queja", "demora"].includes(c.tema) && (c.tipo === "atencion" || c.tipo === "fuera_de_tema" || c.pregunta === true);

/** «¿cómo va mi pedido?»: la contesta el chat con los datos reales del cliente (GET /pedidos/mis), no la IA ni un texto fijo. */
export const esPreguntaDePedido = (c) => c.tipo === "atencion" && c.tema === "pedido";

const codigoDe = (p) => p.codigo ?? `PS-${String(p.id).padStart(4, "0")}`;
const TEXTO_ESTADO = {
  PENDIENTE: (c) => `Tu pedido ${c} está pendiente: ya lo recibimos y pronto empezamos a prepararlo.`,
  EN_PREPARACION: (c) => `Tu pedido ${c} ya está en preparación: estamos armando tus pizzas.`,
};

/** Respuesta del chat sobre el pedido del cliente. `pedidos` es la lista de GET /pedidos/mis (o null si no hay sesión).
 *  Solo existen los estados Pendiente, En preparación y Entregado: nunca se afirma que algo «va en camino». */
export function respuestaPedido({ usuario, pedidos }) {
  if (!usuario) return "Para decirte cómo va tu pedido necesito saber quién eres: inicia sesión y te cuento. También lo ves en «Mis pedidos».";
  if (usuario.rol !== "CLIENTE") return "Los pedidos del local los ves y los actualizas desde el panel, en la sección «Pedidos».";
  const lista = [...(pedidos ?? [])].sort((a, b) => b.id - a.id);
  if (!lista.length) return "Aún no has realizado ningún pedido, así que no tienes ninguno pendiente. Cuando hagas uno, aquí te cuento cómo va.";
  const activos = lista.filter((p) => p.estado !== "ENTREGADO");
  if (!activos.length) return `No tienes pedidos pendientes. Tu último pedido, ${codigoDe(lista[0])}, ya fue entregado.`;
  const frase = (p) => (TEXTO_ESTADO[p.estado] ?? (() => `Tu pedido ${codigoDe(p)} está ${String(p.estado).toLowerCase()}.`))(codigoDe(p));
  if (activos.length === 1) return `${frase(activos[0])} Lo ves en «Mis pedidos».`;
  const etiqueta = { PENDIENTE: "pendiente", EN_PREPARACION: "en preparación" };
  const resumen = activos.slice(0, 3).map((p) => `${codigoDe(p)} está ${etiqueta[p.estado] ?? String(p.estado).toLowerCase()}`).join("; ");
  return `Tienes ${activos.length} pedidos en curso: ${resumen}. Los ves en «Mis pedidos».`;
}

/* ---------------------------------------------------------------------------------------------
 * Ritmo de la conversación: el asistente «piensa» antes de contestar. La espera depende de lo que
 * se le pregunta (una hora se contesta rápido; buscar pizzas o resolver una duda toma más) y del
 * largo del mensaje, con una variación al azar para que no suene mecánico. Siempre es corta: nunca
 * pasa de 3,5 s, para mantener al cliente atento sin que se aburra.
 * ------------------------------------------------------------------------------------------- */
export const RITMO = {
  saludo: [450, 900], gracias: [450, 850], hora: [650, 1200], fecha: [650, 1200],
  respuesta: [600, 1300],        // pasa a la siguiente pregunta
  atencion: [1100, 2100],        // duda de la pizzería
  fuera_de_tema: [900, 1700], respeto: [1000, 1700],
  recomendar: [1600, 2800],      // «Buscando pizzas…» antes de mostrar las tarjetas
  ia: [1200, 2400],              // pregunta libre que contesta la IA (incluye el tiempo real del servicio)
};
export const TOPE_PENSAR_MS = 3500;

/** Milisegundos que el asistente «piensa» antes de responder a `texto` según el `tipo` de respuesta. */
export function tiempoDePensar(tipo, texto = "", azar = Math.random) {
  const [min, max] = RITMO[tipo] ?? RITMO.respuesta;
  const lectura = Math.min(600, String(texto).length * 12); // leer un mensaje largo también toma tiempo
  return Math.min(TOPE_PENSAR_MS, Math.round(min + (max - min) * azar() + lectura));
}

/** Lo que muestra el indicador mientras piensa. */
export const ETIQUETA_PENSANDO = { recomendar: "Buscando pizzas…", atencion: "Revisando…", ia: "Pensando…" };
export const etiquetaPensando = (tipo) => ETIQUETA_PENSANDO[tipo] ?? "Escribiendo…";

/** Pizzas del catálogo que nombra un texto (máximo `max`, en el orden en que aparecen), como tarjetas con la misma forma
 *  que las de la recomendación guiada. Solo pizzas disponibles hoy. No cuenta «Pamplona» cuando es la ciudad
 *  («en Pamplona», «de Pamplona»). Cada tarjeta lleva el tamaño más económico. */
export function pizzasMencionadas(texto, productos = [], max = 3) {
  const t = sinTildes(texto);
  const hallados = [];
  for (const p of productos) {
    if (!p?.nombre || p.disponible === false || p.activo === false) continue;
    const nombre = sinTildes(p.nombre).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    for (const m of t.matchAll(new RegExp(`\\b${nombre}\\b`, "g"))) {
      const antes = t.slice(Math.max(0, m.index - 8), m.index);
      const despues = t.slice(m.index + m[0].length, m.index + m[0].length + 8);
      if (/\b(en|de|desde|hasta|a)\s$/.test(antes) || /^,?\s*norte/.test(despues)) continue; // es la ciudad
      hallados.push({ p, en: m.index });
      break;
    }
  }
  return hallados.sort((a, b) => a.en - b.en).slice(0, max).flatMap(({ p, en }) => {
    const activas = (p.variantes ?? []).filter((x) => x.activo !== false).sort((a, b) => Number(a.precio_total) - Number(b.precio_total));
    // Si el texto nombra un tamaño junto a la pizza («Margarita Familiar»), la tarjeta usa ese; si no, el más económico.
    const cerca = t.slice(Math.max(0, en - 25), en + sinTildes(p.nombre).length + 25);
    const v = activas.find((x) => new RegExp(`\\b${sinTildes(x.nombre ?? "")}\\b`).test(cerca) && x.nombre) ?? activas[0];
    if (!v) return [];
    const ingredientes = (p.ingredientes ?? []).map((i) => (typeof i === "string" ? i : i.nombre)).filter(Boolean);
    return [{
      producto_id: p.id ?? p.producto_id, nombre: p.nombre, imagen_url: p.imagen_url ?? null, variante_id: v.id, tamano: v.nombre,
      precio_unitario: Number(v.precio_total), cantidad: 1, total: Number(v.precio_total), etiqueta: "En el menú",
      razon: ingredientes.length ? `Lleva ${ingredientes.join(", ").toLowerCase()}.` : "Mira los tamaños y precios en el menú.",
    }];
  });
}
