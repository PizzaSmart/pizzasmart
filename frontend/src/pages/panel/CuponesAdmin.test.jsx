import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CuponesAdmin from "./CuponesAdmin.jsx";
import { ToastProvider } from "../../context/Toast.jsx";

const CUPONES = () => [
  { id: 1, codigo: "PIZZA10", porcentaje: 10, activo: true, veces_usado: 4 },
  { id: 2, codigo: "VERANO25", porcentaje: 25, activo: false, veces_usado: 0 },
];
let llamadas;
function simular({ cupones = CUPONES(), respuestas = {} } = {}) {
  llamadas = [];
  globalThis.fetch = vi.fn(async (url, init = {}) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, "");
    const metodo = init.method ?? "GET";
    llamadas.push({ ruta, metodo, cuerpo: init.body ? JSON.parse(init.body) : null });
    const r = respuestas[`${metodo} ${ruta}`];
    if (r) return r;
    if (metodo === "GET") return { ok: true, status: 200, json: async () => cupones };
    if (metodo === "DELETE") return { ok: true, status: 204, json: async () => null };
    return { ok: true, status: 200, json: async () => ({}) };
  });
}
const abrir = () => render(<ToastProvider><CuponesAdmin /></ToastProvider>);
const error = (status, codigo, mensaje, detalles = []) => ({ ok: false, status, json: async () => ({ error: { codigo, mensaje, detalles } }) });
afterEach(() => vi.restoreAllMocks());

test("lista cupones con porcentaje, estado legible y usos", async () => {
  simular();
  abrir();
  expect(await screen.findByText("PIZZA10")).toBeInTheDocument();
  expect(screen.getByText("25 %")).toBeInTheDocument();
  expect(screen.getByText("Inactivo")).toBeInTheDocument();
});

test("un cupón usado no se puede eliminar y dice por qué; el no usado pide confirmación", async () => {
  simular();
  abrir();
  expect(await screen.findByRole("button", { name: "Eliminar PIZZA10" })).toBeDisabled();
  expect(screen.getByText("Usado en 4 pedidos: no se puede eliminar, desactívalo.")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Eliminar VERANO25" }));
  expect(llamadas.some((l) => l.metodo === "DELETE")).toBe(false);
  await userEvent.click(screen.getByRole("button", { name: "¿Seguro? Eliminar" }));
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "DELETE")?.ruta).toBe("/admin/cupones/2"));
});

test("activar y desactivar mandan un PATCH solo con activo", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Desactivar PIZZA10" }));
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "PATCH")).toMatchObject({ ruta: "/admin/cupones/1", cuerpo: { activo: false } }));
  await userEvent.click(screen.getByRole("button", { name: "Activar VERANO25" }));
  await waitFor(() => expect(llamadas.filter((l) => l.metodo === "PATCH")[1]).toMatchObject({ ruta: "/admin/cupones/2", cuerpo: { activo: true } }));
});

test("crear: valida código y porcentaje junto a cada campo", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "+ Crear cupón" }));
  await userEvent.type(screen.getByLabelText("Código *"), "a");
  await userEvent.type(screen.getByLabelText("Descuento (%) *"), "150");
  await userEvent.click(screen.getByRole("button", { name: "Crear cupón" }));
  expect(await screen.findByText("Usa de 3 a 30 letras, números, guion o guion bajo.")).toBeInTheDocument();
  expect(screen.getByText("El descuento va de 1 % a 100 %.")).toBeInTheDocument();
  expect(llamadas.some((l) => l.metodo === "POST")).toBe(false);
});

test("crear un cupón válido manda el código en mayúsculas", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "+ Crear cupón" }));
  await userEvent.type(screen.getByLabelText("Código *"), "navidad20");
  await userEvent.type(screen.getByLabelText("Descuento (%) *"), "20");
  await userEvent.click(screen.getByRole("button", { name: "Crear cupón" }));
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "POST")?.cuerpo).toEqual({ codigo: "NAVIDAD20", porcentaje: 20, activo: true }));
});

test("código repetido (409) se muestra junto al campo", async () => {
  simular({ respuestas: { "POST /admin/cupones": error(409, "CONFLICTO", "Ya existe un cupón con ese código.") } });
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "+ Crear cupón" }));
  await userEvent.type(screen.getByLabelText("Código *"), "nuevo1");
  await userEvent.type(screen.getByLabelText("Descuento (%) *"), "5");
  await userEvent.click(screen.getByRole("button", { name: "Crear cupón" }));
  expect(await screen.findByText("Ya existe un cupón con ese código.")).toBeInTheDocument();
});

test("estados de carga, error y vacío", async () => {
  simular({ respuestas: { "GET /admin/cupones": error(500, "ERROR_INTERNO", "Falló") } });
  const { unmount } = abrir();
  expect(screen.getByText("Cargando cupones…")).toBeInTheDocument();
  expect(await screen.findByText("No pudimos cargar los cupones")).toBeInTheDocument();
  unmount();
  simular({ cupones: [] });
  abrir();
  expect(await screen.findByText("Todavía no hay cupones")).toBeInTheDocument();
});
