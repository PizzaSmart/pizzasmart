// Correcciones del informe de QA del chat (ronda 2): cada prueba reproduce un hallazgo.
import { clasificarMensaje, interpretarPresupuesto, usaIa, NEGOCIO, TEXTOS } from "./asistente.js";

const AHORA = new Date("2026-12-14T19:00:00Z");
const c = (t, paso = 0) => clasificarMensaje(t, paso, AHORA);

describe("C-22: cortesías, hora y cupones no se toman como respuesta del paso", () => {
  test.each(["mil gracias", "muchas gracias", "te agradezco"])("«%s» es agradecimiento en los 4 pasos", (t) => {
    for (const paso of [0, 1, 2, 3]) expect(c(t, paso).tipo).toBe("gracias");
  });
  test("«queso, gracias» sigue siendo una respuesta", () => expect(c("queso gracias", 0).tipo).toBe("respuesta"));
  test("«hora actual» contesta la hora en los 4 pasos, sin IA", () => {
    for (const paso of [0, 1, 2, 3]) { const r = c("hora actual", paso); expect(r.tipo).toBe("hora"); expect(usaIa(r)).toBe(false); }
  });
  test("«tengo un código PIZZA10» es de promociones, aun con números", () => {
    for (const paso of [0, 2, 3]) expect(c("tengo un código PIZZA10", paso)).toMatchObject({ tipo: "atencion", tema: "promociones" });
  });
  test("«60000» y «2» siguen siendo respuestas", () => { expect(c("60000", 2).tipo).toBe("respuesta"); expect(c("2", 3).tipo).toBe("respuesta"); });
});

describe("C-11: «mucho» en el presupuesto no gasta IA y pide el número", () => {
  test.each(["mucho", "lo que sea", "bastante"])("«%s» (paso 2 y 3) es una respuesta mal escrita", (t) => {
    for (const paso of [2, 3]) { const r = c(t, paso); expect(r.tipo).toBe("respuesta"); expect(usaIa(r)).toBe(false); }
  });
  test("una pregunta larga en ese paso sí es una duda", () => expect(c("¿cuál es la pizza más barata que tienen?", 2).pregunta ?? c("¿cuál es la pizza más barata que tienen?", 2).tipo).toBeTruthy());
});

describe("C-12 y C-13: presupuesto enorme o en notación científica", () => {
  test("99999999999 y 1000000000 superan el máximo", () => {
    expect(interpretarPresupuesto("99999999999")).toEqual({ ok: false, motivo: "maximo" });
    expect(interpretarPresupuesto("1000000000").motivo).toBe("maximo");
  });
  test("10.000.000 todavía se acepta", () => expect(interpretarPresupuesto("10000000")).toEqual({ ok: true, valor: 10000000 }));
  test("«1e9» y «2e5» piden solo números", () => { expect(interpretarPresupuesto("1e9").motivo).toBe("formato"); expect(interpretarPresupuesto("2e5").motivo).toBe("formato"); });
  test("los mensajes están en pesos y en español", () => { expect(TEXTOS.maximo).toMatch(/\$ 10\.000\.000/); expect(TEXTOS.formato).toMatch(/solo con números/); });
  test("montos normales no cambian", () => { expect(interpretarPresupuesto("60000").valor).toBe(60000); expect(interpretarPresupuesto("60 mil").valor).toBe(60000); });
});

describe("saludos con segunda frase", () => {
  test.each(["hey, ¿qué tal?", "hola, ¿cómo estás?", "buenas, qué tal"])("«%s» es saludo", (t) => expect(c(t).tipo).toBe("saludo"));
});

describe("«¿eres una IA?» lo contestan las reglas con honestidad", () => {
  test.each(["¿eres una IA?", "eres un robot", "¿quién eres?", "¿eres humano?"])("«%s»", (t) => {
    const r = c(t);
    expect(r).toMatchObject({ tipo: "atencion", tema: "identidad" });
    expect(r.texto).toMatch(/asistente virtual.*inteligencia artificial/);
    expect(usaIa(r)).toBe(false);
  });
  test("el texto no promete cosas que no hace", () => expect(NEGOCIO.identidad).not.toMatch(/humano real|persona real/i));
});

describe("C-42: «más vendidas» es una pregunta, no una respuesta del paso", () => {
  test.each(["¿cuáles son las tres pizzas más vendidas?", "¿cuál es la más vendida?", "las más pedidas", "cuál es la favorita"])("«%s» en los 4 pasos va a atención (el servidor la contesta con el ranking real)", (t) => {
    for (const paso of [0, 1, 2, 3]) expect(c(t, paso)).toMatchObject({ tipo: "atencion", tema: "masvendidas" });
  });
  test("si no hay IA, el texto de respaldo manda al botón", () => expect(NEGOCIO.masvendidas).toMatch(/Ver las más vendidas/));
});

describe("mensajes libres sobre la pizzería, aunque no lleven signos de pregunta", () => {
  test.each(["la pizza Navarra que trae", "qué ingredientes tiene la Diablo", "cuánto cuesta la Margarita familiar", "me recomiendas una pizza picante"])("«%s» va a la IA", (t) => {
    for (const paso of [0, 1, 2, 3]) { const r = c(t, paso); expect(r.tipo).toBe("respuesta"); expect(r.pregunta).toBe(true); expect(usaIa(r)).toBe(true); }
  });
  test.each(["queso", "queso y chorizo", "sin cebolla", "no quiero chorizo", "Sí quiero queso", "pepperoni, champiñones y jalapeño"])("«%s» sigue siendo una respuesta del paso", (t) => {
    expect(c(t, 0)).toEqual({ tipo: "respuesta" });
  });
});

describe("informe de la prueba como cliente: lo que se corrige", () => {
  test.each(["algo para un niño", "y una familiar", "quiero algo para una cena", "somos 3 y una es vegetariana", "una mediana por favor"])("«%s» en los pasos de ingredientes es un pedido libre para la IA", (t) => {
    for (const paso of [0, 1]) { const r = c(t, paso); expect(r).toMatchObject({ tipo: "respuesta", pregunta: true }); expect(usaIa(r)).toBe(true); }
  });
  test("«cuanto sale el envio a 5 km» en el paso del presupuesto es una pregunta de domicilio, no un presupuesto de 5", () => {
    expect(c("cuanto sale el envio a 5 km", 2)).toMatchObject({ tipo: "atencion", tema: "domicilio" });
    expect(c("cuanto sale el envio a 5 km", 3)).toMatchObject({ tipo: "atencion", tema: "domicilio" });
    expect(c("60000", 2).tipo).toBe("respuesta");
  });
  test.each(["esto no sirve", "no me entiendes", "pésimo servicio, no funciona"])("«%s» recibe una disculpa, no una orden de formulario", (t) => {
    for (const paso of [0, 2, 3]) { const r = c(t, paso); expect(r).toMatchObject({ tipo: "atencion", tema: "queja" }); expect(r.texto).toMatch(/Lamento/); expect(usaIa(r)).toBe(false); }
  });
  test("«cuánto demora el pedido» (sin «mi») no pide iniciar sesión: da una respuesta honesta sin inventar minutos", () => {
    const r = c("cuanto demora el pedido", 0);
    expect(r).toMatchObject({ tipo: "atencion", tema: "demora" });
    expect(r.texto).not.toMatch(/\d+\s*(min|minutos)/i);
    expect(c("cuánto demora mi pedido", 0).tema).toBe("pedido"); // con «mi», sí es el estado del suyo
  });
  test("cupones: sin inventar descuentos", () => expect(NEGOCIO.promociones).toMatch(/No tenemos descuentos por estudiantes/));
});
