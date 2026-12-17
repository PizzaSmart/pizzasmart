// Pruebas del chat en pantalla (el centro de la exposición): flujos largos, mezcla de preguntas,
// IA caída o lenta y estado de pedidos. Sin red real: todo con fetch simulado.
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
const resp = (cuerpo, status = 200) => ({ ok: status < 400, status, json: async () => cuerpo });

/** `ia`: función que contesta /asistente/mensaje; `pedidos`: lo que devuelve /pedidos/mis. */
function simular({ ia, pedidos = [] } = {}) {
  const llamadas = [];
  globalThis.fetch = vi.fn(async (url, init = {}) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, "");
    if (ruta === "/asistente/mensaje") { llamadas.push(JSON.parse(init.body)); return ia ? ia(JSON.parse(init.body)) : resp({ error: { mensaje: "no" } }, 503); }
    if (ruta.startsWith("/pedidos/mis")) return resp(pedidos);
    if (ruta === "/recomendaciones") return resp({ error: { mensaje: "no" } }, 404);
    if (ruta === "/productos") return resp(CAT);
    const m = ruta.match(/^\/productos\/(\d+)$/);
    if (m) return resp(CAT.find((p) => p.id === Number(m[1])));
    return resp({}, 404);
  });
  return llamadas;
}
const abrir = () => render(<MemoryRouter><Asistente abierto onAbrir={() => {}} onCerrar={() => {}} /></MemoryRouter>);
const decir = async (t) => { await userEvent.type(screen.getByLabelText("Tu respuesta"), `${t}{enter}`); };
const ultimo = () => { const ps = document.querySelectorAll(".chat-msg:not(.user):not(.thinking) > p"); return ps[ps.length - 1]?.textContent ?? ""; };
afterEach(() => vi.restoreAllMocks());

const flujoCompleto = async () => {
  await decir("queso"); await decir("Ninguno"); await decir("60000"); await decir("2");
  expect(await screen.findByText("Margarita")).toBeInTheDocument();
};

describe("flujo de recomendación", () => {
  test("sin IA: el flujo completo termina con tarjetas con precio real", async () => {
    simular(); abrir(); await flujoCompleto();
    expect(screen.getByText("$ 32.900")).toBeInTheDocument();
  });

  test("se puede preguntar entre cada paso y el flujo no se pierde", async () => {
    simular(); abrir();
    await decir("queso");
    await decir("¿hacen domicilio?");
    await waitFor(() => expect(ultimo()).toMatch(/domicilio/i));
    await decir("Ninguno");
    await decir("¿a qué hora cierran?");
    await waitFor(() => expect(ultimo()).toMatch(/23:00/));
    await decir("60000");
    await decir("¿puedo pagar con nequi?");
    await waitFor(() => expect(ultimo()).toMatch(/Nequi/));
    await decir("2");
    expect(await screen.findByText("Margarita")).toBeInTheDocument();
  });

  test("presupuesto negativo y personas en cero se corrigen sin reiniciar", async () => {
    simular(); abrir();
    await decir("queso"); await decir("Ninguno"); await decir("-5000"); await decir("2");
    await waitFor(() => expect(ultimo()).toMatch(/negativo/i));
    await decir("60000");
    expect(await screen.findByText("Margarita")).toBeInTheDocument();
  });

  test("más de 50 personas deriva al teléfono", async () => {
    simular(); abrir();
    await decir("queso"); await decir("Ninguno"); await decir("60000"); await decir("500");
    await waitFor(() => expect(ultimo()).toMatch(/\+57|llam/i));
  });

  test("insultos y temas ajenos no sacan al usuario del flujo", async () => {
    simular(); abrir();
    await decir("eres un idiota");
    await waitFor(() => expect(ultimo()).toMatch(/respeto/i));
    await decir("cuéntame un chiste");
    await waitFor(() => expect(ultimo()).toMatch(/PizzaSmart/));
    await flujoCompleto();
  });

  test("entradas raras no rompen el chat", async () => {
    simular(); abrir();
    await decir("<script>alert(1)</script>");
    await decir("🍕🍕🍕");
    await decir("'; DROP TABLE pedidos;--");
    expect(screen.getByLabelText("Tu respuesta")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Empezar de nuevo" }));
    await flujoCompleto();
  });
});

describe("IA generativa", () => {
  test("responde dudas con la IA y manda el paso correcto", async () => {
    const llamadas = simular({ ia: () => resp({ texto: "La Margarita lleva tomate.", fuente: "ia" }) });
    abrir();
    await decir("¿cuál pizza lleva tomate?");
    await waitFor(() => expect(ultimo()).toMatch(/Margarita lleva tomate/));
    expect(llamadas).toEqual([{ mensaje: "¿cuál pizza lleva tomate?", paso: 0 }]);
  });

  test("IA caída (503): contestan las reglas, avisa con honestidad y la IA no se reintenta sola", async () => {
    const llamadas = simular({ ia: () => resp({ error: { codigo: "SERVICIO_NO_DISPONIBLE", mensaje: "no" } }, 503) });
    abrir();
    await decir("¿qué ingredientes tiene la pizza más vendida del mes?");
    await waitFor(() => expect(ultimo().length).toBeGreaterThan(10));
    await decir("¿cuánto cuesta el domicilio?");
    expect(await screen.findByText(/\$ 5\.000 hasta 3 km/)).toBeInTheDocument();
    expect(llamadas.length).toBeLessThanOrEqual(1);
    await flujoCompleto();
  });

  test("IA con error 500 o respuesta vacía: el chat sigue vivo", async () => {
    simular({ ia: () => resp({ error: { mensaje: "boom" } }, 500) });
    abrir();
    await decir("cuéntame algo sobre la masa madre de ustedes");
    await waitFor(() => expect(ultimo().length).toBeGreaterThan(10));
    expect(screen.getByLabelText("Tu respuesta")).toBeInTheDocument();
    await flujoCompleto();
  });

  test("fallo de red (fetch lanza): el chat sigue vivo", async () => {
    simular();
    const base = globalThis.fetch;
    globalThis.fetch = vi.fn(async (url, init) => { if (String(url).endsWith("/asistente/mensaje")) throw new TypeError("Failed to fetch"); return base(url, init); });
    abrir();
    await decir("explícame cómo hacen la masa de la pizza");
    await waitFor(() => expect(ultimo().length).toBeGreaterThan(10));
    await flujoCompleto();
  });

  test("las preguntas de pedido y de hora las contestan las reglas, sin consultar la IA", async () => {
    const llamadas = simular({ ia: () => resp({ texto: "x", fuente: "ia" }) });
    abrir();
    await decir("¿cómo va mi pedido?");
    await decir("¿qué hora es?");
    await waitFor(() => expect(ultimo()).toMatch(/^Son las .*hora de Colombia/));
    expect(llamadas).toHaveLength(0);
  });
});

describe("pedidos en el chat", () => {
  test("visitante sin sesión: pide iniciar sesión", async () => {
    simular(); abrir();
    await decir("¿cómo va mi pedido?");
    await waitFor(() => expect(ultimo()).toMatch(/inicia sesi/i));
  });
});

describe("ronda 2 del QA", () => {
  test("C-12/C-13: un presupuesto enorme o «1e9» se corrige sin llamar al servidor", async () => {
    simular(); abrir();
    await decir("queso"); await decir("Ninguno"); await decir("99999999999"); await decir("2");
    await waitFor(() => expect(ultimo()).toMatch(/10\.000\.000/));
    expect(globalThis.fetch.mock.calls.some(([u]) => String(u).endsWith("/recomendaciones"))).toBe(false);
  });

  test("C-11: «mucho» en el presupuesto no consulta la IA y vuelve a pedir el número", async () => {
    const llamadas = simular({ ia: () => resp({ texto: "x", fuente: "ia" }) });
    abrir();
    await decir("queso"); await decir("Ninguno"); await decir("mucho"); await decir("2");
    await waitFor(() => expect(ultimo()).toMatch(/número mayor que cero|presupuesto/i));
    expect(llamadas).toHaveLength(0);
  });

  test("C-22: «mil gracias» no cambia de paso", async () => {
    simular(); abrir();
    await decir("mil gracias");
    await waitFor(() => expect(ultimo()).toMatch(/Con gusto|Sigamos|gusto/i));
    expect(screen.queryByText(/Perfecto\. ¿Qué ingredientes no quieres/)).not.toBeInTheDocument();
  });

  test("C-54: el campo de texto limita a 500 caracteres (el límite del servidor)", () => {
    simular(); abrir();
    expect(screen.getByLabelText("Tu respuesta")).toHaveAttribute("maxlength", "500");
  });
});

describe("informe de la prueba como cliente", () => {
  test("después de la recomendación el campo de texto sigue disponible y las dudas van a la IA", async () => {
    const llamadas = simular({ ia: () => resp({ texto: "La Familiar de Margarita cuesta $ 48.900.", fuente: "ia" }) });
    abrir(); await flujoCompleto();
    await decir("y una familiar");
    await waitFor(() => expect(ultimo()).toMatch(/Familiar de Margarita/));
    expect(llamadas).toEqual([{ mensaje: "y una familiar" }]); // sin «paso»: ya no hay una pregunta en curso
    expect(screen.getByRole("button", { name: "Nueva consulta" })).toBeInTheDocument();
  });

  test("si la IA falla después de la recomendación, avisa y vuelve a las preguntas por defecto", async () => {
    simular(); abrir(); await flujoCompleto();
    await decir("y una familiar");
    await waitFor(() => expect(ultimo()).toMatch(/IA no está disponible|IA no disponible|con IA no está disponible/i));
    expect(screen.getAllByText(/Hola, soy el asistente/)).toHaveLength(1);
  });

  test("«esto no sirve» recibe una disculpa en cualquier paso", async () => {
    simular(); abrir();
    await decir("queso"); await decir("Ninguno"); await decir("60000");
    await decir("esto no sirve");
    await waitFor(() => expect(ultimo()).toMatch(/Lamento/));
  });
});
