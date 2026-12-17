import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Asistente from "./Asistente.jsx";

const trio = (id, base) => [
  { id: id * 10 + 1, nombre: "Personal", precio_total: base - 10000, activo: true },
  { id: id * 10 + 2, nombre: "Mediana", precio_total: base, activo: true },
  { id: id * 10 + 3, nombre: "Familiar", precio_total: base + 16000, activo: true }];
const CAT = [
  { id: 1, nombre: "Pamplona", precio_base: 38900, imagen_url: null, disponible: true, ingredientes: [{ nombre: "Chorizo pamplonica" }, { nombre: "Mozzarella" }], variantes: trio(1, 38900) },
  { id: 4, nombre: "Margarita", precio_base: 32900, imagen_url: null, disponible: true, ingredientes: [{ nombre: "Fior di latte" }], variantes: trio(4, 32900) },
];
function simular(recomendar) {
  globalThis.fetch = vi.fn(async (url, init = {}) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, "");
    if (ruta === "/recomendaciones") return recomendar ?? { ok: false, status: 404, json: async () => ({ error: { mensaje: "no" } }) };
    if (ruta === "/productos") return { ok: true, status: 200, json: async () => CAT };
    const m = ruta.match(/^\/productos\/(\d+)$/);
    return { ok: true, status: 200, json: async () => CAT.find((p) => p.id === Number(m[1])) };
  });
}
const abrir = () => render(<MemoryRouter><Asistente abierto onAbrir={() => {}} onCerrar={() => {}} /></MemoryRouter>);
const decir = async (t) => { await userEvent.type(screen.getByLabelText("Tu respuesta"), `${t}{enter}`); };
afterEach(() => vi.restoreAllMocks());

/** Último mensaje del asistente (sin contar el indicador «pensando»). */
const ultimoDelBot = () => { const ps = document.querySelectorAll(".chat-msg:not(.user):not(.thinking) > p"); return ps[ps.length - 1]?.textContent ?? ""; };
/** La respuesta a una duda o tema ajeno NO termina repitiendo la pregunta del paso (los botones ya muestran el paso). */
const esperarRespuestaSinPregunta = async (patron) => {
  await waitFor(() => expect(ultimoDelBot()).toMatch(patron));
  expect(ultimoDelBot()).not.toMatch(/Qué ingredientes/);
};

test("flujo completo con el cálculo local: tarjetas con precio, motivo y botón", async () => {
  simular();
  abrir();
  expect(screen.getByText(/Hola, soy el asistente de PizzaSmart/)).toBeInTheDocument();
  await decir("Sí quiero queso");
  expect(await screen.findByText(/Qué ingredientes no quieres/i)).toBeInTheDocument();
  await decir("No quiero chorizo");
  await decir("60000");
  await decir("2");
  expect(await screen.findByText("Margarita")).toBeInTheDocument();
  expect(screen.getByText("Destacado de la casa")).toBeInTheDocument();
  expect(screen.getByText("$ 32.900")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ver detalle y pedir" })).toBeInTheDocument();
  expect(screen.queryByText("Pamplona")).not.toBeInTheDocument();
});

test("presupuesto negativo: el mensaje aparece y el chat vuelve a la pregunta del presupuesto, sin repetir las demás", async () => {
  simular();
  abrir();
  await decir("queso"); await decir("Ninguno"); await decir("-20000");
  expect(await screen.findByText("El presupuesto no puede ser negativo. Corrígelo e indícame un valor mayor que cero.")).toBeInTheDocument();
  await decir("60000"); await decir("2");
  expect(await screen.findByText("Margarita")).toBeInTheDocument();
});

test("más de 50 personas deriva al teléfono y se puede corregir", async () => {
  simular();
  abrir();
  await decir("queso"); await decir("Ninguno"); await decir("60000"); await decir("51");
  expect(await screen.findByText(/\+57 601 555 0198/)).toBeInTheDocument();
  await decir("2");
  expect(await screen.findByText("Margarita")).toBeInTheDocument();
});

test("conflicto entre «sí» y «no»: pregunta cuál quiere y, al elegir, consulta", async () => {
  simular();
  abrir();
  await decir("queso"); await decir("queso"); await decir("60000"); await decir("2");
  expect(await screen.findByText(/Mencionaste ese ingrediente en las dos respuestas/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Sí lo quiero" }));
  expect(await screen.findByText("Margarita")).toBeInTheDocument();
});

test("sin coincidencias ofrece ajustar respuestas o ver el menú", async () => {
  simular();
  abrir();
  await decir("picante"); await decir("Ninguno"); await decir("60000"); await decir("2");
  expect(await screen.findByText(/No encontré pizzas con esas preferencias/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ajustar respuestas" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ver el menú completo" })).toBeInTheDocument();
});

/** Respuesta con la forma de docs/contratos/api_recomendaciones.md (T3-13). */
const TARJETA = { producto_id: 4, nombre: "Margarita", categoria: "Clásicas", imagen_url: null, titulo: "Margarita · Mediana", etiqueta: "Más entregada", unidades_entregadas: 3,
  lineas: [{ variante_id: 42, nombre: "Mediana", cantidad: 1, precio_unitario: 32900, subtotal: 32900 }], total: 32900,
  motivo: "Lleva queso; no lleva cebolla; Mediana alcanza para 2 personas." };
const REAL = {
  tipo: "RECOMENDACIONES", mensaje: "Estas opciones llevan queso y no llevan cebolla:", aviso: null,
  gustos: ["queso", "chorizo"], evitar: ["cebolla"], presupuesto: 60000, personas: 2, no_reconocidos: ["zzz"],
  recomendaciones: [TARJETA], alternativas: [],
};
const respuesta = (cambios) => ({ ok: true, status: 200, json: async () => ({ ...REAL, ...cambios }) });

test("con el endpoint real: traduce las respuestas al contrato y pinta lo que devuelve", async () => {
  simular(respuesta());
  abrir();
  await decir("Sí quiero queso y chorizo"); await decir("cebolla"); await decir("60 mil"); await decir("somos 2");
  expect(await screen.findByText("Estas opciones llevan queso y no llevan cebolla:")).toBeInTheDocument();
  expect(screen.getByText("Margarita")).toBeInTheDocument();
  expect(screen.getByText("· Mediana")).toBeInTheDocument();
  expect(screen.getByText("$ 32.900")).toBeInTheDocument();
  expect(screen.getByText("Popular")).toBeInTheDocument();
  expect(screen.getByText(/Lleva queso; no lleva cebolla/)).toBeInTheDocument();
  expect(screen.getByText(/No reconocí: zzz/)).toBeInTheDocument();
  const llamada = globalThis.fetch.mock.calls.find(([u]) => String(u).endsWith("/recomendaciones"));
  expect(llamada[1].method).toBe("POST");
  expect(JSON.parse(llamada[1].body)).toEqual({ gustos: ["queso", "chorizo"], evitar: ["cebolla"], presupuesto: 60000, personas: 2 });
});

test("«Sin preferencia» y «Ninguno» se mandan como listas vacías", async () => {
  simular(respuesta());
  abrir();
  await decir("Sin preferencia"); await decir("Ninguno"); await decir("$ 60.000"); await decir("2");
  await screen.findByText("Margarita");
  const llamada = globalThis.fetch.mock.calls.find(([u]) => String(u).endsWith("/recomendaciones"));
  expect(JSON.parse(llamada[1].body)).toEqual({ gustos: [], evitar: [], presupuesto: 60000, personas: 2 });
});

test("varios tamaños en una tarjeta: muestra la combinación y el total", async () => {
  const lineas = [{ variante_id: 43, nombre: "Familiar", cantidad: 1, precio_unitario: 48900, subtotal: 48900 }, { variante_id: 42, nombre: "Mediana", cantidad: 1, precio_unitario: 32900, subtotal: 32900 }];
  simular(respuesta({ recomendaciones: [{ ...TARJETA, lineas, total: 81800 }] }));
  abrir();
  await decir("queso"); await decir("Ninguno"); await decir("100000"); await decir("6");
  expect(await screen.findByText("· 1 Familiar + 1 Mediana")).toBeInTheDocument();
  expect(screen.getByText("$ 81.800")).toBeInTheDocument();
});

test("conflicto que detecta el servidor: pregunta cuál quiere y vuelve a consultar sin repetirlo", async () => {
  simular();
  const error = { ok: false, status: 422, json: async () => ({ error: { codigo: "DATOS_INVALIDOS", mensaje: "Mencionaste ese ingrediente en las dos respuestas. ¿Lo quieres o no?", detalles: [{ campo: "evitar", ingrediente: "vegetales" }] } }) };
  globalThis.fetch = vi.fn().mockResolvedValueOnce(error).mockResolvedValueOnce(respuesta());
  abrir();
  await decir("verduras y queso"); await decir("vegetales"); await decir("60000"); await decir("2");
  await userEvent.click(await screen.findByRole("button", { name: "No lo quiero" }));
  expect(await screen.findByText("Margarita")).toBeInTheDocument();
  expect(JSON.parse(globalThis.fetch.mock.calls[1][1].body)).toMatchObject({ gustos: ["queso"], evitar: ["vegetales"] });
});

test("422 del servidor: muestra detalles[0].mensaje y vuelve a la pregunta de ese campo", async () => {
  simular({ ok: false, status: 422, json: async () => ({ error: { codigo: "DATOS_INVALIDOS", mensaje: "x", detalles: [{ campo: "body.presupuesto", mensaje: "Mensaje del servidor sobre el presupuesto." }] } }) });
  abrir();
  await decir("queso"); await decir("Ninguno"); await decir("5"); await decir("2");
  expect(await screen.findByText("Mensaje del servidor sobre el presupuesto.")).toBeInTheDocument();
  expect(screen.getByPlaceholderText("Ej. 60000")).toBeInTheDocument();
});

test("«sin resultados» es un 200 con mensaje: se muestran las alternativas (T3-14) y se ofrece ajustar", async () => {
  simular(respuesta({ tipo: "SIN_COINCIDENCIAS", recomendaciones: [], alternativas: [TARJETA], mensaje: "No encontré pizzas con esas preferencias. ¿Quieres ajustar tus respuestas?", no_reconocidos: [] }));
  abrir();
  await decir("queso"); await decir("Ninguno"); await decir("60000"); await decir("2");
  expect(await screen.findByText(/No encontré pizzas con esas preferencias/)).toBeInTheDocument();
  expect(screen.getByText("Margarita")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ajustar respuestas" })).toBeInTheDocument();
});

test("alcance: contesta la hora, redirige lo ajeno y no lo toma como respuesta (T4-13)", async () => {
  simular();
  abrir();
  await decir("¿Qué hora es?");
  expect(await screen.findByText(/^Son las .*hora de Colombia/)).toBeInTheDocument();
  await decir("cuéntame un chiste");
  await esperarRespuestaSinPregunta(/PizzaSmart/);
  expect(screen.queryByText(/Qué ingredientes no quieres/i)).not.toBeInTheDocument(); // sigue en la primera pregunta
  await decir("¿Cuánto cuesta el domicilio?");
  expect(await screen.findByText(/\$ 5\.000 hasta 3 km/)).toBeInTheDocument();
  await decir("Sí quiero queso");
  expect(await screen.findByText(/Perfecto\. ¿Qué ingredientes no quieres/)).toBeInTheDocument();
  await decir("No quiero chorizo");
  await decir("60000");
  await decir("2");
  expect(await screen.findByText("Margarita")).toBeInTheDocument();
});

test("piensa antes de contestar: muestra el indicador y bloquea el envío mientras tanto", async () => {
  simular();
  const ritmo = vi.fn(() => 150);
  render(<MemoryRouter><Asistente abierto onAbrir={() => {}} onCerrar={() => {}} ritmo={ritmo} /></MemoryRouter>);
  await decir("¿Cuánto cuesta el domicilio?");
  expect(screen.getByRole("status", { name: "Revisando…" })).toBeInTheDocument();
  expect(screen.getByLabelText("Tu respuesta")).toBeDisabled();
  expect(await screen.findByText(/\$ 5\.000 hasta 3 km/)).toBeInTheDocument();
  expect(ritmo).toHaveBeenCalledWith("atencion", "¿Cuánto cuesta el domicilio?");
  await waitFor(() => expect(screen.getByLabelText("Tu respuesta")).not.toBeDisabled());
  await decir("queso");
  expect(screen.getByRole("status", { name: "Escribiendo…" })).toBeInTheDocument();
  expect(await screen.findByText(/Perfecto\. ¿Qué ingredientes no quieres/)).toBeInTheDocument();
});

/** Igual que simular(), pero /asistente/mensaje responde con `ia(cuerpo)` (T4-14). */
function simularConIa(ia) {
  simular();
  const base = globalThis.fetch;
  const llamadas = [];
  globalThis.fetch = vi.fn(async (url, init = {}) => {
    if (String(url).endsWith("/asistente/mensaje")) { const cuerpo = JSON.parse(init.body); llamadas.push(cuerpo); return ia(cuerpo); }
    return base(url, init);
  });
  return llamadas;
}
const ok = (texto) => ({ ok: true, status: 200, json: async () => ({ texto, fuente: "ia" }) });
const caida = { ok: false, status: 503, json: async () => ({ error: { codigo: "SERVICIO_NO_DISPONIBLE", mensaje: "no" } }) };

test("con IA: contesta dudas y temas ajenos con la IA, sin repetir la pregunta del paso y sin tomarlo como respuesta (T4-14)", async () => {
  const llamadas = simularConIa((c) => ok(c.mensaje.includes("fútbol")
    ? "Eso se sale de lo que manejo, pero con gusto te ayudo con tu pizza."
    : "La Margarita lleva tomate y fior di latte; la Mediana cuesta $ 32.900."));
  abrir();
  await decir("¿Cuál pizza lleva tomate?");
  await esperarRespuestaSinPregunta(/La Margarita lleva tomate/);
  await decir("háblame de fútbol");
  await esperarRespuestaSinPregunta(/Eso se sale de lo que manejo/);
  expect(llamadas).toEqual([{ mensaje: "¿Cuál pizza lleva tomate?", paso: 0 }, { mensaje: "háblame de fútbol", paso: 0 }]);
  await decir("¿Qué hora es?"); // la hora la dicen las reglas, sin IA
  expect(await screen.findByText(/^Son las .*hora de Colombia/)).toBeInTheDocument();
  expect(llamadas).toHaveLength(2);
  await decir("queso");
  expect(await screen.findByText(/Perfecto\. ¿Qué ingredientes no quieres/)).toBeInTheDocument();
});

test("si la IA no está disponible (503) contestan las reglas y no se vuelve a esperar por ella", async () => {
  const llamadas = simularConIa(() => caida);
  abrir();
  await decir("cuéntame un chiste");
  await esperarRespuestaSinPregunta(/PizzaSmart/);
  await decir("¿Cuánto cuesta el domicilio?");
  expect(await screen.findByText(/\$ 5\.000 hasta 3 km/)).toBeInTheDocument();
  expect(llamadas).toHaveLength(1);
});

test("sin IA, una pregunta sobre ingredientes sigue funcionando como respuesta del paso", async () => {
  simularConIa(() => caida);
  abrir();
  await decir("¿con queso?");
  expect(await screen.findByText(/Perfecto\. ¿Qué ingredientes no quieres/)).toBeInTheDocument();
});

describe("accesibilidad y red (T4-07)", () => {
  function Contenedor() {
    const [abierto, setAbierto] = React.useState(false);
    return (<MemoryRouter>
      <button onClick={() => setAbierto(true)}>Abrir asistente (banner)</button>
      <Asistente abierto={abierto} onAbrir={() => setAbierto(true)} onCerrar={() => setAbierto(false)} />
    </MemoryRouter>);
  }

  test("al abrir el foco va al campo y al cerrar con Esc vuelve a quien lo abrió", async () => {
    simular();
    render(<Contenedor />);
    const banner = screen.getByRole("button", { name: "Abrir asistente (banner)" });
    await userEvent.click(banner);
    expect(screen.getByLabelText("Tu respuesta")).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(banner).toHaveFocus();
  });

  test("el historial es un role=log con nombre", async () => {
    simular();
    abrir();
    expect(screen.getByRole("log", { name: "Conversación con el asistente" })).toBeInTheDocument();
  });

  test("sin conexión: mensaje claro, Reintentar y la conversación no se pierde", async () => {
    globalThis.fetch = vi.fn(async () => { throw new TypeError("Failed to fetch"); });
    abrir();
    await decir("queso"); await decir("Ninguno"); await decir("60000"); await decir("2");
    expect(await screen.findByText(/No pude conectarme para buscar pizzas/)).toBeInTheDocument();
    simular();
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Margarita")).toBeInTheDocument();
  });

  test("servidor que tarda: avisa y permite cancelar", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    globalThis.fetch = vi.fn((_u, init) => new Promise((_ok, no) => init.signal.addEventListener("abort", () => no(Object.assign(new Error("abort"), { name: "AbortError" })))));
    abrir();
    await decir("queso"); await decir("Ninguno"); await decir("60000"); await decir("2");
    await vi.advanceTimersByTimeAsync(6500);
    expect(await screen.findByText(/está tardando más de lo normal/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(await screen.findByText(/Cancelé la búsqueda/)).toBeInTheDocument();
    vi.useRealTimers();
  });
});

describe("T4-41 · más vendidas y accesibilidad", () => {
  const RANKING = { tipo: "MAS_VENDIDAS", mensaje: "Estas son las pizzas con más unidades entregadas.", aviso: null, items: [
    { puesto: 1, producto_id: 4, nombre: "Margarita", categoria: "Clásicas", unidades_entregadas: 5, variante_id: 42 },
    { puesto: 2, producto_id: 1, nombre: "Pamplona", categoria: "Especiales", unidades_entregadas: 3, variante_id: 12 },
    { puesto: 3, producto_id: 2, nombre: "Hawaiana", categoria: "Clásicas", unidades_entregadas: 1, variante_id: 22 }] };
  const conRanking = (respuesta) => {
    globalThis.fetch = vi.fn(async (url) => {
      if (String(url).includes("/recomendaciones/mas-vendidas")) return respuesta();
      return { ok: false, status: 404, json: async () => ({ error: { mensaje: "no" } }) };
    });
  };

  test("al abrir, el foco queda en «Tu respuesta»", () => {
    simular();
    abrir();
    expect(screen.getByLabelText("Tu respuesta")).toHaveFocus();
  });

  test("«Ver las más vendidas» muestra el ranking 1, 2, 3 con unidades", async () => {
    conRanking(() => ({ ok: true, status: 200, json: async () => RANKING }));
    abrir();
    await userEvent.click(screen.getByRole("button", { name: "Ver las más vendidas" }));
    const lista = await screen.findByRole("list", { name: "Pizzas más vendidas" });
    const filas = lista.querySelectorAll("li");
    expect(filas).toHaveLength(3);
    expect(filas[0]).toHaveTextContent("1");
    expect(filas[0]).toHaveTextContent("Margarita");
    expect(filas[0]).toHaveTextContent("5 unidades entregadas");
    expect(filas[2]).toHaveTextContent("Hawaiana");
    expect(screen.getByLabelText("Tu respuesta")).toBeInTheDocument(); // sigue la conversación
  });

  test("sin pedidos entregados muestra destacadas sin puestos y con el aviso", async () => {
    conRanking(() => ({ ok: true, status: 200, json: async () => ({ ...RANKING, tipo: "DESTACADAS", aviso: "Aún no hay pedidos entregados: estas son destacadas de la casa.", items: RANKING.items.map((i) => ({ ...i, puesto: null, unidades_entregadas: null })) }) }));
    abrir();
    await userEvent.click(screen.getByRole("button", { name: "Ver las más vendidas" }));
    expect(await screen.findByRole("list", { name: "Destacadas de la casa" })).toBeInTheDocument();
    expect(screen.getByText(/Aún no hay pedidos entregados/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Puesto 1")).not.toBeInTheDocument();
  });

  test("si falla el servidor ofrece «Reintentar»", async () => {
    let falla = true;
    conRanking(() => (falla ? { ok: false, status: 500, json: async () => ({ error: { mensaje: "x" } }) } : { ok: true, status: 200, json: async () => RANKING }));
    abrir();
    await userEvent.click(screen.getByRole("button", { name: "Ver las más vendidas" }));
    expect(await screen.findByText(/No pude traer las más vendidas/)).toBeInTheDocument();
    falla = false;
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("list", { name: "Pizzas más vendidas" })).toBeInTheDocument();
  });

  test("«Empezar de nuevo» también aparece tras ver las más vendidas y limpia la conversación", async () => {
    conRanking(() => ({ ok: true, status: 200, json: async () => RANKING }));
    abrir();
    expect(screen.queryByRole("button", { name: "Empezar de nuevo" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Ver las más vendidas" }));
    await screen.findByRole("list", { name: "Pizzas más vendidas" });
    await userEvent.click(screen.getByRole("button", { name: "Empezar de nuevo" }));
    expect(screen.queryByRole("list", { name: "Pizzas más vendidas" })).not.toBeInTheDocument();
  });
});

test("el campo de texto recupera el cursor después de que el asistente contesta (sin tocar el cuadro otra vez)", async () => {
  simular();
  abrir();
  const campo = screen.getByLabelText("Tu respuesta");
  campo.focus();
  await decir("queso");
  await waitFor(() => expect(screen.getByLabelText("Tu respuesta")).not.toBeDisabled());
  await waitFor(() => expect(screen.getByLabelText("Tu respuesta")).toHaveFocus());
});

test("un presupuesto escrito en una frase («Mi presupuesto es de 350.000») no devuelve al cliente a esa pregunta", async () => {
  simular();
  abrir();
  await decir("queso");
  await decir("ninguno");
  await decir("Mi presupuesto es de 350.000");
  await decir("15");
  expect(screen.queryByText(/Necesito un número mayor que cero/)).not.toBeInTheDocument();
  expect((await screen.findAllByRole("button", { name: "Ver detalle y pedir" })).length).toBeGreaterThan(0);
});

test("después de una respuesta libre solo quedan «Ver las más vendidas» y «Seguir con la recomendación»; esta retoma la pregunta guiada", async () => {
  simularConIa(() => ok("La Margarita lleva tomate y fior di latte."));
  abrir();
  expect(screen.getByRole("button", { name: "Ver las más vendidas" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Chorizo" })).toBeInTheDocument(); // en la pregunta guiada sí hay ingredientes
  await decir("¿Cuál pizza lleva tomate?");
  await esperarRespuestaSinPregunta(/La Margarita lleva tomate/);
  expect(screen.getByRole("button", { name: "Ver las más vendidas" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Chorizo" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Seguir con la recomendación" }));
  expect(screen.queryByRole("button", { name: "Seguir con la recomendación" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Chorizo" })).toBeInTheDocument();
});

test("una respuesta de la IA que nombra una pizza del menú muestra su tarjeta con «Ver detalle y pedir»", async () => {
  simularConIa(() => ok("Te recomiendo la Margarita, es muy clásica."));
  abrir();
  await decir("¿Cuál me recomiendas para algo sencillo?");
  await esperarRespuestaSinPregunta(/Te recomiendo la Margarita/);
  expect(await screen.findByRole("button", { name: "Ver detalle y pedir" })).toBeInTheDocument();
});

test("si la IA falla con una pregunta libre sobre una pizza: avisa y reinicia con las preguntas por defecto", async () => {
  simularConIa(() => caida);
  abrir();
  await decir("la pizza Navarra que trae");
  expect(await screen.findByText(/El asistente con IA no está disponible en este momento\. Seguimos con las preguntas por defecto/)).toBeInTheDocument();
  expect(screen.getAllByText(/Hola, soy el asistente de PizzaSmart/)).toHaveLength(1); // el chat se reinició
  expect(screen.queryByText("la pizza Navarra que trae")).not.toBeInTheDocument();
  expect(screen.queryByText(/Perfecto\. ¿Qué ingredientes no quieres/)).not.toBeInTheDocument(); // no se tomó como respuesta
  await decir("queso"); // y las preguntas por defecto funcionan
  expect(await screen.findByText(/Perfecto\. ¿Qué ingredientes no quieres/)).toBeInTheDocument();
});

test("con la IA ya caída, otra pregunta libre avisa y repite la pregunta del paso, sin reiniciar", async () => {
  const llamadas = simularConIa(() => caida);
  abrir();
  await decir("la pizza Navarra que trae");
  await screen.findByText(/El asistente con IA no está disponible/);
  await decir("queso");
  await screen.findByText(/Perfecto\. ¿Qué ingredientes no quieres/);
  await decir("qué ingredientes tiene la Diablo");
  expect(await screen.findAllByText(/El asistente con IA no está disponible/)).toHaveLength(2); // el primero y este
  expect(screen.getByText(/El asistente con IA no está disponible en este momento\. Seguimos con las preguntas por defecto\. .*ingredientes no quieres/)).toBeInTheDocument();
  expect(llamadas).toHaveLength(1); // no se volvió a esperar por la IA
});

test("con la IA disponible, un mensaje libre sobre una pizza (sin signos de pregunta) lo contesta la IA y el flujo no cambia", async () => {
  const llamadas = simularConIa(() => ok("La Navarra lleva chorizo y mozzarella."));
  abrir();
  await decir("la pizza Navarra que trae");
  expect(await screen.findByText("La Navarra lleva chorizo y mozzarella.")).toBeInTheDocument();
  expect(llamadas).toEqual([{ mensaje: "la pizza Navarra que trae", paso: 0 }]);
  expect(screen.queryByText(/Perfecto\. ¿Qué ingredientes no quieres/)).not.toBeInTheDocument();
});

test("presupuesto «0»: se rechaza en la misma pregunta, sin pasar a «personas»", async () => {
  simular();
  abrir();
  await decir("queso"); await decir("Ninguno");
  await decir("0");
  expect(await screen.findByText(/Necesito un número mayor que cero para el presupuesto/)).toBeInTheDocument();
  expect(screen.getByPlaceholderText("Ej. 60000")).toBeInTheDocument();
});

test("doble clic rápido en un botón rápido envía una sola vez", async () => {
  simular();
  abrir();
  const boton = screen.getByRole("button", { name: "Queso" });
  await userEvent.dblClick(boton);
  await waitFor(() => expect(screen.getByText(/Perfecto\. ¿Qué ingredientes no quieres/)).toBeInTheDocument());
  expect(screen.getAllByText("Queso", { selector: ".chat-msg.user > p" })).toHaveLength(1);
});
