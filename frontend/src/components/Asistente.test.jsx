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
  await decir("queso"); await decir("Ninguno"); await decir("-20000"); await decir("2");
  expect(await screen.findByText("El presupuesto no puede ser negativo. Corrígelo e indícame un valor mayor que cero.")).toBeInTheDocument();
  await decir("60000");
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

const REAL = {
  modo: "REGLAS", mensaje: "Estas opciones llevan queso y no llevan cebolla:", nota: "Aún no hay pedidos entregados, así que son destacados de la casa; no afirmamos cuáles son las más populares.",
  recomendaciones: [{ producto_id: 4, nombre: "Margarita", categoria: "Clásicas", imagen_url: null, variante_id: 42, tamano: "Mediana", detalle: "33 cm", precio_unitario: 32900, cantidad: 1, total: 32900,
    coincidencias: ["queso"], etiqueta: "Destacado de la casa", razon: "Lleva queso; no lleva cebolla; tamaño mediana (33 cm) para 2 personas." }],
  precio_minimo: 32900, criterios: {}, no_reconocidos: ["zzz"],
};

test("con el endpoint real: manda las cuatro respuestas tal como se escribieron y pinta lo que devuelve", async () => {
  simular({ ok: true, status: 200, json: async () => REAL });
  abrir();
  await decir("queso y chorizo"); await decir("cebolla"); await decir("60 mil"); await decir("somos 2");
  expect(await screen.findByText("Estas opciones llevan queso y no llevan cebolla:")).toBeInTheDocument();
  expect(screen.getByText("Margarita")).toBeInTheDocument();
  expect(screen.getByText("Destacado de la casa")).toBeInTheDocument();
  expect(screen.getByText(/Lleva queso; no lleva cebolla/)).toBeInTheDocument();
  expect(screen.getByText(/No reconocí: zzz/)).toBeInTheDocument();
  const llamada = globalThis.fetch.mock.calls.find(([u]) => String(u).endsWith("/recomendaciones"));
  expect(llamada[1].method).toBe("POST");
  expect(JSON.parse(llamada[1].body)).toEqual({ ingredientes_si: ["queso y chorizo"], ingredientes_no: ["cebolla"], presupuesto: "60 mil", personas: "somos 2" });
});

test("422 del servidor: muestra detalles[0].mensaje y vuelve a la pregunta de ese campo", async () => {
  simular({ ok: false, status: 422, json: async () => ({ error: { codigo: "DATOS_INVALIDOS", mensaje: "x", detalles: [{ campo: "presupuesto", mensaje: "Mensaje del servidor sobre el presupuesto." }] } }) });
  abrir();
  await decir("queso"); await decir("Ninguno"); await decir("-5"); await decir("2");
  expect(await screen.findByText("Mensaje del servidor sobre el presupuesto.")).toBeInTheDocument();
  expect(screen.getByPlaceholderText("Ej. 60000")).toBeInTheDocument();
});

test("«sin resultados» es un 200 con mensaje: se muestra y se ofrece ajustar", async () => {
  simular({ ok: true, status: 200, json: async () => ({ ...REAL, recomendaciones: [], mensaje: "No encontré pizzas con esas preferencias. ¿Quieres ajustar tus respuestas?", nota: null, no_reconocidos: [] }) });
  abrir();
  await decir("queso"); await decir("Ninguno"); await decir("60000"); await decir("2");
  expect(await screen.findByText(/No encontré pizzas con esas preferencias/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ajustar respuestas" })).toBeInTheDocument();
});
