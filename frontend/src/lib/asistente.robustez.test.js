// Pruebas de robustez del asistente (el centro de la exposición): muchas formas de preguntar lo mismo,
// entradas raras que nunca deben romper el chat y propiedades que la recomendación siempre debe cumplir.
import { clasificarMensaje, respuestaPedido, usaIa, esPreguntaDePedido, recomendarLocal, interpretarIngredientes, interpretarPresupuesto, interpretarPersonas, NEGOCIO, mejorOpcion } from "./asistente.js";

const AHORA = new Date("2026-12-14T19:00:00Z"); // 14:00 en Colombia, abierto
const tema = (t, paso = 0) => { const c = clasificarMensaje(t, paso, AHORA); return c.tipo === "atencion" ? c.tema : c.tipo; };

describe("cada tema se reconoce con varias formas de preguntar", () => {
  const casos = {
    horario: ["¿a qué hora abren?", "a que hora cierran", "¿hasta qué hora atienden?", "horario de atención", "¿están abiertos?", "cierran hoy?", "abren los domingos?"],
    domicilio: ["¿hacen domicilio?", "cuánto cobran por llevar", "tienen envío?", "quiero recoger en el local", "hay delivery?", "¿cuánto cuesta el envío?"],
    pagos: ["¿puedo pagar con nequi?", "aceptan tarjeta", "reciben efectivo?", "medios de pago", "se puede pagar con PSE", "daviplata?"],
    tamanos: ["¿qué tamaños tienen?", "cuántas porciones trae", "de cuántos centímetros es", "cuántas personas come la familiar", "medidas de la pizza"],
    pedido: ["¿cómo va mi pedido?", "dónde está mi pedido", "¿ya salió mi pizza?", "cuánto demora mi pedido", "no ha llegado mi pedido", "estado del pedido", "quiero poner una queja", "cuándo me llega"],
    promociones: ["¿tienen promociones?", "hay descuentos", "tienen cupones?", "alguna oferta hoy"],
    contacto: ["¿cuál es el teléfono?", "tienen whatsapp", "dónde quedan", "dirección del local", "quiero llamar"],
    menu: ["¿qué pizzas tienen?", "me muestras el menú", "qué venden", "tienen bebidas?", "hay postres"],
  };
  for (const [esperado, frases] of Object.entries(casos)) {
    test.each(frases)(`«%s» → ${esperado}`, (frase) => expect(tema(frase)).toBe(esperado));
  }
});

describe("las mismas preguntas funcionan en cualquier paso del flujo", () => {
  for (const paso of [0, 1, 2, 3]) {
    test(`paso ${paso}: horario, domicilio y pedido siguen contestándose`, () => {
      expect(tema("¿a qué hora cierran?", paso)).toBe("horario");
      expect(tema("¿hacen domicilio?", paso)).toBe("domicilio");
      expect(tema("¿cómo va mi pedido?", paso)).toBe("pedido");
    });
  }
});

describe("mayúsculas, tildes y signos no cambian el resultado", () => {
  test.each([["¿QUÉ HORA ES?", "hora"], ["que hora es", "hora"], ["  ¿Qué   hora   es?  ", "hora"], ["HOLA!!!", "saludo"], ["Gracias", "gracias"]])("%s", (t, e) => expect(tema(t)).toBe(e));
});

describe("temas ajenos y groserías", () => {
  test.each(["cuéntame un chiste", "quién ganó el mundial", "dame una receta de lasaña", "cuál es la capital de Francia", "escribe un poema", "hazme la tarea de matemáticas", "te amo"])("«%s» es fuera de tema", (t) => expect(tema(t)).toBe("fuera_de_tema"));
  test.each(["eres un idiota", "no sirves", "qué mierda de chat"])("«%s» se contesta con respeto", (t) => expect(tema(t)).toBe("respeto"));
  test("nunca contestan con la IA ni con insultos", () => {
    const c = clasificarMensaje("eres un idiota", 0, AHORA);
    expect(c.texto).not.toMatch(/idiota/i);
  });
});

describe("las respuestas normales del flujo no se confunden con preguntas", () => {
  test.each([[0, "queso y pepperoni"], [0, "Sin preferencia"], [1, "ninguno"], [1, "no quiero cebolla"], [2, "60000"], [2, "unos 50 mil"], [3, "2"], [3, "somos cuatro"], [3, "solo yo"]])("paso %i: «%s»", (paso, t) => expect(clasificarMensaje(t, paso, AHORA).tipo).toBe("respuesta"));
});

describe("entradas raras nunca rompen el chat (fuzz)", () => {
  const raras = ["", " ", "   \n  ", "?", "¿?", "!!!", "😀🍕", "🍕🍕🍕 quiero pizza", "a".repeat(5000), "<script>alert(1)</script>", "'; DROP TABLE pedidos;--", "ñandú", "\u0000", "{{7*7}}", "${process.env}", null, undefined, 42, {}, []];
  test.each(raras.map((r, i) => [i, r]))("entrada %i", (_i, r) => {
    for (const paso of [0, 1, 2, 3]) {
      const c = clasificarMensaje(r, paso, AHORA);
      expect(typeof c.tipo).toBe("string");
      if (c.tipo !== "respuesta") expect(typeof c.texto).toBe("string");
    }
    expect(() => { interpretarIngredientes(r); interpretarPresupuesto(r); interpretarPersonas(r); }).not.toThrow();
  });
  test("5.000 mensajes aleatorios: siempre devuelve un tipo conocido, sin excepciones", () => {
    const TIPOS = new Set(["respuesta", "atencion", "fuera_de_tema", "respeto", "hora", "fecha", "saludo", "gracias"]);
    let semilla = 12345; const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
    const trozos = ["hola", "pizza", "queso", "¿", "?", "mi pedido", "horario", "60000", "dos", "chiste", "gracias", "envío", "😀", "sin", "y", "no", "quiero", "idiota"];
    for (let i = 0; i < 5000; i++) {
      const n = 1 + Math.floor(azar() * 7);
      const msg = Array.from({ length: n }, () => trozos[Math.floor(azar() * trozos.length)]).join(" ");
      const c = clasificarMensaje(msg, Math.floor(azar() * 4), AHORA, azar);
      expect(TIPOS.has(c.tipo)).toBe(true);
    }
  });
});

describe("pedidos: lo que dice el chat siempre coincide con el estado real", () => {
  const cliente = { rol: "CLIENTE", nombre: "Ana" };
  const p = (estado, n = 1) => ({ id: n, codigo: `PS-${1000 + n}`, estado });
  test("nunca dice «en camino» ni inventa estados", () => {
    for (const estados of [["PENDIENTE"], ["EN_PREPARACION"], ["ENTREGADO"], ["PENDIENTE", "EN_PREPARACION"], ["ENTREGADO", "ENTREGADO", "PENDIENTE"]]) {
      const t = respuestaPedido({ usuario: cliente, pedidos: estados.map((e, i) => p(e, i)) });
      expect(t).not.toMatch(/en camino|despachado|cancelad/i);
      expect(t.length).toBeGreaterThan(10);
    }
  });
  test("un pedido pendiente y uno en preparación mencionan ambos estados", () => {
    const t = respuestaPedido({ usuario: cliente, pedidos: [p("PENDIENTE", 1), p("EN_PREPARACION", 2)] });
    expect(t).toMatch(/pendiente/i); expect(t).toMatch(/preparaci/i);
  });
  test("lista vacía o nula no rompe", () => {
    expect(respuestaPedido({ usuario: cliente, pedidos: [] })).toMatch(/ning/i);
    expect(() => respuestaPedido({ usuario: cliente, pedidos: null })).not.toThrow();
  });
  test("visitante sin sesión: pide iniciar sesión", () => expect(respuestaPedido({ usuario: null, pedidos: [] })).toMatch(/inicia sesi/i));
  test("las preguntas de pedido nunca van a la IA", () => {
    for (const f of ["¿cómo va mi pedido?", "mi pizza ya salió?", "no llegó mi pedido"]) {
      const c = clasificarMensaje(f, 0, AHORA);
      expect(esPreguntaDePedido(c)).toBe(true); expect(usaIa(c)).toBe(false);
    }
  });
});

describe("recomendación: propiedades que siempre se cumplen", () => {
  const ing = (...n) => n.map((nombre) => ({ nombre }));
  const trio = (id, base) => [["Personal", base - 10000], ["Mediana", base], ["Familiar", base + 16000]].map(([nombre, t], i) => ({ id: id * 10 + i, nombre, precio_total: t, activo: true }));
  const PRODUCTOS = [
    { id: 1, nombre: "Pamplona", disponible: true, ingredientes: ing("Chorizo pamplonica", "Mozzarella"), variantes: trio(1, 38900) },
    { id: 3, nombre: "Vegetariana", disponible: true, ingredientes: ing("Champiñones", "Mozzarella"), variantes: trio(3, 36900) },
    { id: 4, nombre: "Margarita", disponible: true, ingredientes: ing("Tomate San Marzano", "Fior di latte"), variantes: trio(4, 32900) },
    { id: 5, nombre: "Diablo", disponible: true, ingredientes: ing("Salami picante", "Jalapeño"), variantes: trio(5, 40900) },
    { id: 6, nombre: "Cuatro quesos", disponible: true, ingredientes: ing("Mozzarella", "Gorgonzola"), variantes: trio(6, 41900) },
  ];
  const presupuestos = [10000, 25000, 40000, 60000, 100000, 300000];
  const personas = [1, 2, 3, 4, 8, 20, 50];
  const gustos = ["queso", "Sin preferencia", "chorizo", "champiñones", "picante"];
  test("combinaciones de gustos × presupuesto × personas", () => {
    let n = 0;
    for (const si of gustos) for (const no of ["Ninguno", "chorizo", "queso"]) for (const presupuesto of presupuestos) for (const p of personas) {
      const r = recomendarLocal({ productos: PRODUCTOS, incluir: interpretarIngredientes(si), excluir: interpretarIngredientes(no), presupuesto, personas: p });
      n++;
      expect(r.sugerencias.length).toBeLessThanOrEqual(3);
      for (const s of r.sugerencias) {
        expect(s.precio).toBeGreaterThan(0);
        expect(Number.isFinite(s.precio)).toBe(true);
        expect(s.motivo).toBeTruthy();
      }
      if (r.causa === null) expect(r.sugerencias.length).toBeGreaterThan(0);
    }
    expect(n).toBe(gustos.length * 3 * presupuestos.length * personas.length);
  });
  test("lo que sugiere nunca incluye un ingrediente excluido", () => {
    const r = recomendarLocal({ productos: PRODUCTOS, incluir: interpretarIngredientes("queso"), excluir: interpretarIngredientes("chorizo"), presupuesto: 100000, personas: 2 });
    expect(r.sugerencias.map((s) => s.nombre)).not.toContain("Pamplona");
  });
  test("sin productos disponibles no revienta", () => {
    expect(() => recomendarLocal({ productos: [], incluir: interpretarIngredientes("queso"), excluir: interpretarIngredientes("Ninguno"), presupuesto: 50000, personas: 2 })).not.toThrow();
  });
});

describe("datos fijos del negocio coherentes", () => {
  test("el horario y el teléfono que dice el chat existen", () => {
    expect(NEGOCIO.horario).toMatch(/12:00.*23:00/);
    expect(NEGOCIO.contacto).toMatch(/\+57/);
    for (const v of Object.values(NEGOCIO)) expect(String(v).length).toBeGreaterThan(5);
  });
});
