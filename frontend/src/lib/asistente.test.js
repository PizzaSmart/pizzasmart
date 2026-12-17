import { usaIa, esPreguntaDePedido, respuestaPedido, clasificarMensaje, RITMO, tiempoDePensar, TOPE_PENSAR_MS, VARIANTES, consultaLocal, NEGOCIO, TEXTOS_ALCANCE, interpretarIngredientes, interpretarPersonas, interpretarPresupuesto, recomendarLocal, sinIngredientes, TEXTOS } from "./asistente.js";

const ing = (...n) => n.map((nombre) => ({ nombre }));
const v = (id, nombre, total) => ({ id, nombre, precio_total: total, activo: true });
const trio = (id, base) => [v(id * 10 + 1, "Personal", base - 10000), v(id * 10 + 2, "Mediana", base), v(id * 10 + 3, "Familiar", base + 16000)];
const PRODUCTOS = [
  { id: 1, nombre: "Pamplona", ingredientes: ing("Chorizo pamplonica", "Mozzarella"), variantes: trio(1, 38900) },
  { id: 3, nombre: "Vegetariana", ingredientes: ing("Champiñones", "Mozzarella"), variantes: trio(3, 36900) },
  { id: 4, nombre: "Margarita", ingredientes: ing("Tomate San Marzano", "Fior di latte"), variantes: trio(4, 32900) },
  { id: 5, nombre: "Diablo", ingredientes: ing("Salami picante", "Jalapeño"), variantes: trio(5, 40900) },
  { id: 6, nombre: "Cuatro quesos", ingredientes: ing("Mozzarella", "Gorgonzola"), variantes: trio(6, 41900) },
];

describe("presupuesto", () => {
  test.each([["60000", 60000], ["60.000", 60000], ["$60.000", 60000], ["60 mil", 60000], ["60mil", 60000], ["$ 100.000", 100000]])("acepta %s", (t, n) =>
    expect(interpretarPresupuesto(t)).toEqual({ ok: true, valor: n }));
  test("negativo", () => expect(interpretarPresupuesto("-20000")).toEqual({ ok: false, motivo: "negativo" }));
  test.each(["0", "abc", ""])("cero o no numérico: %j", (t) => expect(interpretarPresupuesto(t).motivo).toBe("cero"));
  test("rango", () => expect(interpretarPresupuesto("40000-60000").motivo).toBe("rango"));
  test.each([["Mi presupuesto es de 350.000", 350000], ["tengo 60 mil pesos", 60000], ["unos $80.000 para 4 personas", 80000], ["son 45000", 45000]])("dentro de una frase: %s", (t, n) =>
    expect(interpretarPresupuesto(t)).toEqual({ ok: true, valor: n }));
  test("frase con dos cantidades de dinero es rango", () => expect(interpretarPresupuesto("entre 30 mil y 50 mil").motivo).toBe("rango"));
  test("frase sin número es cero", () => expect(interpretarPresupuesto("no sé cuánto").motivo).toBe("cero"));
});

describe("personas", () => {
  test("1 a 50", () => { expect(interpretarPersonas("2").valor).toBe(2); expect(interpretarPersonas("50").valor).toBe(50); });
  test.each([["somos 15", 15], ["para 15 personas", 15], ["15 personas", 15], ["somos 5 en total", 5]])("acepta frases: %s", (t, n) => expect(interpretarPersonas(t).valor).toBe(n));
  test("más de 50 deriva al teléfono", () => expect(interpretarPersonas("51").motivo).toBe("grupo_grande"));
  test.each(["0", "-3", "dos", "2.5", ""])("inválido: %j", (t) => expect(interpretarPersonas(t).motivo).toBe("invalido"));
});

describe("ingredientes", () => {
  test("«sí quiero queso»", () => expect(interpretarIngredientes("Sí quiero queso").claves).toEqual(["queso"]));
  test("varios", () => expect(interpretarIngredientes("queso y chorizo").claves).toEqual(["queso", "chorizo"]));
  test("Ninguno / Sin preferencia son válidos y vacíos", () => {
    expect(interpretarIngredientes("Ninguno")).toMatchObject({ ok: true, claves: [] });
    expect(interpretarIngredientes("Sin preferencia")).toMatchObject({ ok: true, claves: [] });
  });
  test("texto sin relación", () => expect(interpretarIngredientes("hola").ok).toBe(false));
  test("ingrediente del catálogo que no está en los grupos", () => expect(interpretarIngredientes("gorgonzola", ["Gorgonzola"]).ok).toBe(true));
});

describe("recomendación local", () => {
  const consulta = (si, no, presupuesto, personas) => recomendarLocal({ productos: PRODUCTOS, incluir: interpretarIngredientes(si), excluir: interpretarIngredientes(no), presupuesto, personas });

  test("caso del diseño: queso, sin chorizo, $60.000, 2 personas -> tres Medianas", () => {
    const r = consulta("queso", "chorizo", 60000, 2);
    expect(r.causa).toBeNull();
    expect(r.sugerencias.map((s) => `${s.nombre} ${s.variante} ${s.precio}`)).toEqual(["Margarita Mediana 32900", "Vegetariana Mediana 36900", "Cuatro quesos Mediana 41900"]);
    expect(r.sugerencias.every((s) => s.motivo && s.etiqueta === "Destacado de la casa")).toBe(true);
    expect(r.aviso).toBe(TEXTOS.sinVentas);
  });
  test("máximo tres", () => expect(consulta("Sin preferencia", "Ninguno", 200000, 2).sugerencias).toHaveLength(3));
  test("presupuesto insuficiente indica la opción más económica", () => {
    const r = consulta("queso", "Ninguno", 1000, 2);
    expect(r.causa).toBe("PRESUPUESTO_INSUFICIENTE");
    expect(r.opcion_mas_economica.total).toBe(32900);
  });
  test("ingredientes incompatibles -> sin coincidencias", () => expect(consulta("chorizo", "chorizo", 60000, 2).causa).toBe("SIN_COINCIDENCIAS"));
  test("no recomienda productos no disponibles ni variantes inactivas", () => {
    const productos = [{ ...PRODUCTOS[2], disponible: false }, { ...PRODUCTOS[3], variantes: PRODUCTOS[3].variantes.map((x) => ({ ...x, activo: false })) }];
    const r = recomendarLocal({ productos, incluir: interpretarIngredientes("Ninguno"), excluir: interpretarIngredientes("Ninguno"), presupuesto: 90000, personas: 2 });
    expect(r.sugerencias).toEqual([]);
  });
  test("grupos grandes usan varias pizzas y el precio sigue siendo el real", () => {
    const r = consulta("queso", "Ninguno", 200000, 6);
    expect(r.sugerencias[0].cantidad).toBeGreaterThan(1);
    expect(r.sugerencias[0].total).toBe(r.sugerencias[0].precio * r.sugerencias[0].cantidad);
  });
});

describe("respaldo local con la forma del contrato T3-13", () => {
  const base = { productos: PRODUCTOS, si: "queso", no: "chorizo", presupuesto: "60.000", personas: "2" };
  test("devuelve recomendaciones con tamano, precio_unitario y razon", () => {
    const { respuesta } = consultaLocal(base);
    expect(respuesta.recomendaciones[0]).toMatchObject({ nombre: "Margarita", tamano: "Mediana", precio_unitario: 32900, cantidad: 1 });
    expect(respuesta.recomendaciones[0].razon).toMatch(/queso/i);
  });
  test("errores con campo y mensaje", () => {
    expect(consultaLocal({ ...base, presupuesto: "-1" }).error).toMatchObject({ campo: "presupuesto" });
    expect(consultaLocal({ ...base, personas: "99" }).error).toMatchObject({ campo: "personas" });
    expect(consultaLocal({ ...base, si: "hola" }).error).toMatchObject({ campo: "ingredientes_si" });
    expect(consultaLocal({ ...base, no: "queso" }).error).toMatchObject({ campo: "ingredientes_no", ingredientes: ["queso"] });
  });
  test("sinIngredientes quita solo lo que está en conflicto", () => expect(sinIngredientes("queso y chorizo", ["queso"])).toEqual(["chorizo"]));
});

describe("alcance del asistente (T4-13)", () => {
  const AHORA = new Date("2026-12-14T04:03:00Z"); // 11:03 p. m. del 13 de diciembre en Bogotá
  test.each(["¿Qué hora es?", "me das la hora", "Dime la hora por favor"])("responde la hora: %s", (t) => {
    const r = clasificarMensaje(t, 0, AHORA);
    expect(r.tipo).toBe("hora");
    expect(r.texto).toMatch(/11:03/);
  });
  test("responde la fecha", () => expect(clasificarMensaje("¿qué día es hoy?", 2, AHORA).texto).toMatch(/13 de diciembre/));
  test.each([
    ["¿Cuánto cuesta el domicilio?", "domicilio"], ["¿Aceptan Nequi?", "pagos"], ["¿Qué tamaños tienen?", "tamanos"],
    ["¿Hasta qué hora atienden?", "horario"], ["¿Tienen promociones?", "promociones"], ["¿Dónde va mi pedido?", "pedido"],
    ["¿Cuál es el teléfono?", "contacto"], ["¿Qué pizzas hay en el menú?", "menu"],
  ])("contesta dudas de la pizzería: %s", (t, tema) => {
    const r = clasificarMensaje(t, 0);
    expect(r).toMatchObject({ tipo: "atencion", tema });
    expect(r.texto).toBe(NEGOCIO[tema]);
  });
  test.each([
    ["Cuéntame un chiste", 0], ["¿Quién ganó el partido de ayer?", 0], ["escribe un poema sobre el mar", 1],
    ["¿Cuál es la capital de Francia?", 1], ["hazme la tarea de matemáticas", 0], ["¿qué opinas del presidente?", 2], ["háblame de fútbol", 3],
  ])("redirige lo ajeno al negocio: %s", (t, paso) => expect(clasificarMensaje(t, paso)).toEqual({ tipo: "fuera_de_tema", texto: TEXTOS_ALCANCE.fueraDeTema }));
  test.each([
    ["Sí quiero queso", 0], ["chorizo y champiñones", 0], ["pepperoni", 0], ["Sin preferencia", 0], ["Ninguno", 1], ["piña", 1],
    ["60000", 2], ["$ 60.000", 2], ["-20000", 2], ["60 mil", 2], ["2", 3], ["51", 3], ["dos", 3],
  ])("las respuestas del flujo siguen pasando: %s", (t, paso) => expect(clasificarMensaje(t, paso).tipo).toBe("respuesta"));
});

describe("evaluación de alcance: casos reales (T4-13)", () => {
  test.each([
    ["que horas son", 1, "hora"], ["para mi y mi novia", 3, "respuesta"], ["no sé", 3, "respuesta"],
    ["escríbeme un poema", 0, "fuera_de_tema"], ["te amo", 0, "fuera_de_tema"], ["recomiéndame una película", 1, "fuera_de_tema"],
    ["cómo está el clima hoy", 0, "fuera_de_tema"], ["dame una receta de lasaña", 0, "fuera_de_tema"], ["eres una ia?", 0, "fuera_de_tema"],
    ["idiota", 0, "respeto"], ["eres un inútil", 2, "respeto"],
    ["tienen pizza vegana?", 0, "respuesta"], ["cuál lleva más queso?", 0, "respuesta"], ["hawaiana", 0, "respuesta"],
  ])("%s (paso %i) → %s", (t, paso, tipo) => expect(clasificarMensaje(t, paso).tipo).toBe(tipo));

  test("las respuestas fuera de tema varían, son respetuosas y llevan de vuelta a PizzaSmart", () => {
    const textos = new Set([0, 0.3, 0.6, 0.99].map((a) => clasificarMensaje("cuéntame un chiste", 0, new Date(), () => a).texto));
    expect(textos.size).toBe(VARIANTES.fuera_de_tema.length);
    for (const t of textos) expect(t).toMatch(/PizzaSmart/);
    for (const t of [...VARIANTES.fuera_de_tema, ...VARIANTES.respeto]) expect(t).not.toMatch(/idiota|tonto|no seas/i);
  });
});

describe("ritmo: el asistente piensa antes de contestar", () => {
  test("cada tipo queda dentro de su rango y nunca pasa del tope", () => {
    for (const [tipo, [min, max]] of Object.entries(RITMO)) {
      expect(tiempoDePensar(tipo, "", () => 0)).toBe(min);
      expect(tiempoDePensar(tipo, "", () => 0.999)).toBeLessThanOrEqual(max);
      expect(tiempoDePensar(tipo, "x".repeat(500), () => 1)).toBeLessThanOrEqual(TOPE_PENSAR_MS);
    }
  });
  test("la hora se contesta más rápido que una duda o una búsqueda de pizzas", () => {
    expect(tiempoDePensar("hora", "", () => 0.5)).toBeLessThan(tiempoDePensar("atencion", "", () => 0.5));
    expect(tiempoDePensar("atencion", "", () => 0.5)).toBeLessThan(tiempoDePensar("recomendar", "", () => 0.5));
  });
  test("un mensaje largo toma un poco más que uno corto", () =>
    expect(tiempoDePensar("atencion", "¿cuánto cuesta el domicilio hasta el norte de la ciudad?", () => 0.5)).toBeGreaterThan(tiempoDePensar("atencion", "¿envío?", () => 0.5)));
  test("varía de un mensaje a otro", () => expect(tiempoDePensar("respuesta", "", () => 0.1)).not.toBe(tiempoDePensar("respuesta", "", () => 0.9)));
});

describe("qué contesta la IA generativa (T4-14)", () => {
  test.each([
    ["¿Cuánto cuesta el domicilio?", 0, true], ["cuéntame un chiste", 0, true], ["¿cuál lleva más queso?", 0, true],
    ["¿Qué hora es?", 0, false], ["hola", 0, false], ["gracias", 2, false], ["idiota", 0, false],
    ["queso", 0, false], ["60000", 2, false],
  ])("%s → %s", (t, paso, ia) => expect(usaIa(clasificarMensaje(t, paso))).toBe(ia));
});

describe("la hora dice si ya cerramos", () => {
  test("antes del cierre", () => expect(clasificarMensaje("¿qué hora es?", 0, new Date("2026-12-14T01:30:00Z")).texto).toMatch(/8:30.*Atendemos todos los días de 12:00 a 23:00/));
  test("después del cierre", () => expect(clasificarMensaje("¿qué hora es?", 0, new Date("2026-12-14T04:46:00Z")).texto).toMatch(/11:46.*Por hoy ya cerramos/));
});

describe("estado del pedido en el chat", () => {
  const cliente = { rol: "CLIENTE", nombre: "Ana" };
  it("reconoce preguntas sobre un pedido ya hecho", () => {
    for (const q of ["¿Cómo va mi pedido?", "mi pedido ya salió?", "cuánto demora mi pedido", "¿Dónde está mi pedido?", "estado de mi pedido"]) {
      const c = clasificarMensaje(q, 0);
      expect(esPreguntaDePedido(c), q).toBe(true);
      expect(usaIa(c)).toBe(false);
    }
    expect(esPreguntaDePedido(clasificarMensaje("¿qué pizzas hay?", 0))).toBe(false);
  });
  it("sin sesión pide iniciar sesión", () => {
    expect(respuestaPedido({ usuario: null, pedidos: null })).toMatch(/inicia sesión/);
  });
  it("cliente sin pedidos: aún no ha realizado ninguno", () => {
    expect(respuestaPedido({ usuario: cliente, pedidos: [] })).toMatch(/Aún no has realizado ningún pedido/);
  });
  it("dice el estado real: pendiente y en preparación, sin inventar «en camino»", () => {
    const pend = respuestaPedido({ usuario: cliente, pedidos: [{ id: 7, codigo: "PS-1007", estado: "PENDIENTE" }] });
    expect(pend).toMatch(/PS-1007 está pendiente/);
    const prep = respuestaPedido({ usuario: cliente, pedidos: [{ id: 7, codigo: "PS-1007", estado: "EN_PREPARACION" }] });
    expect(prep).toMatch(/en preparación/);
    expect(`${pend} ${prep}`).not.toMatch(/en camino/i);
  });
  it("si todo está entregado, no hay pedidos pendientes", () => {
    expect(respuestaPedido({ usuario: cliente, pedidos: [{ id: 3, codigo: "PS-1003", estado: "ENTREGADO" }] })).toMatch(/No tienes pedidos pendientes.*PS-1003.*entregado/);
  });
  it("varios en curso: los resume", () => {
    const r = respuestaPedido({ usuario: cliente, pedidos: [{ id: 9, codigo: "PS-1009", estado: "PENDIENTE" }, { id: 8, codigo: "PS-1008", estado: "EN_PREPARACION" }] });
    expect(r).toMatch(/2 pedidos en curso.*PS-1009 está pendiente.*PS-1008 está en preparación/);
  });
  it("el personal es enviado al panel", () => {
    expect(respuestaPedido({ usuario: { rol: "ADMIN" }, pedidos: null })).toMatch(/panel/);
  });
});
