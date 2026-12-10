import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CuponesAdmin from "./CuponesAdmin.jsx";
import { ToastProvider } from "../../context/Toast.jsx";

const CUPONES = [
  { id: 1, codigo: "PIZZA10", porcentaje: 10, activo: true, usos: 3 },
  { id: 2, codigo: "NUEVO", porcentaje: 15, activo: false, usos: 0 },
];
let llamadas;
function simular(respuestas = {}) {
  llamadas = [];
  globalThis.fetch = vi.fn(async (url, init = {}) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, "");
    const metodo = init.method ?? "GET";
    llamadas.push({ ruta, metodo, cuerpo: init.body ? JSON.parse(init.body) : null });
    return respuestas[metodo] ?? { ok: true, status: metodo === "DELETE" ? 204 : 200, json: async () => (metodo === "GET" ? CUPONES : CUPONES[0]) };
  });
}
const cambio = () => llamadas.find((l) => l.metodo !== "GET");
const abrir = () => render(<ToastProvider><CuponesAdmin /></ToastProvider>);
beforeEach(() => simular());
afterEach(() => vi.restoreAllMocks());

test("lista los cupones con su descuento, estado y usos", async () => {
  abrir();
  expect(await screen.findByText("PIZZA10")).toBeInTheDocument();
  expect(screen.getByText("10%")).toBeInTheDocument();
  expect(screen.getByText("3 pedidos")).toBeInTheDocument();
  expect(screen.getByText("Inactivo")).toBeInTheDocument();
});

test("no envía un cupón inválido", async () => {
  abrir();
  await userEvent.type(screen.getByLabelText("Código"), "a b");
  await userEvent.type(screen.getByLabelText("Descuento (%)"), "150");
  await userEvent.click(screen.getByRole("button", { name: "+ Agregar cupón" }));
  expect(screen.getByText(/sin espacios ni tildes/)).toBeInTheDocument();
  expect(screen.getByText(/entre 1 y 100/)).toBeInTheDocument();
  expect(cambio()).toBeUndefined();
});

test("crea un cupón y limpia el formulario", async () => {
  abrir();
  await userEvent.type(screen.getByLabelText("Código"), "verano20");
  await userEvent.type(screen.getByLabelText("Descuento (%)"), "20");
  await userEvent.click(screen.getByRole("button", { name: "+ Agregar cupón" }));
  await waitFor(() => expect(cambio()).toMatchObject({ metodo: "POST", ruta: "/admin/cupones", cuerpo: { codigo: "VERANO20", porcentaje: 20, activo: true } }));
  await waitFor(() => expect(screen.getByLabelText("Código")).toHaveValue(""));
});

test("si el servidor lo rechaza, muestra el motivo y conserva lo escrito", async () => {
  simular({ POST: { ok: false, status: 409, json: async () => ({ error: { codigo: "CONFLICTO", mensaje: "Ya existe un cupón con ese código." } }) } });
  abrir();
  await userEvent.type(screen.getByLabelText("Código"), "PIZZA10");
  await userEvent.type(screen.getByLabelText("Descuento (%)"), "20");
  await userEvent.click(screen.getByRole("button", { name: "+ Agregar cupón" }));
  expect(await screen.findByText("Ya existe un cupón con ese código.")).toBeInTheDocument();
  expect(screen.getByLabelText("Código")).toHaveValue("PIZZA10");
});

test("edita el porcentaje y desactiva", async () => {
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Editar PIZZA10" }));
  const campo = screen.getByLabelText("Descuento de PIZZA10");
  await userEvent.clear(campo); await userEvent.type(campo, "25");
  await userEvent.click(screen.getByRole("button", { name: "Guardar PIZZA10" }));
  await waitFor(() => expect(cambio()).toMatchObject({ metodo: "PATCH", ruta: "/admin/cupones/1", cuerpo: { porcentaje: 25 } }));
  await userEvent.click(await screen.findByRole("button", { name: "Desactivar PIZZA10" }));
  await waitFor(() => expect(llamadas.some((l) => l.cuerpo?.activo === false)).toBe(true));
});

test("solo se elimina un cupón sin usos, y pide confirmación", async () => {
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Eliminar NUEVO" }));
  expect(screen.queryByRole("button", { name: "Eliminar PIZZA10" })).not.toBeInTheDocument();
  expect(cambio()).toBeUndefined();
  await userEvent.click(screen.getByRole("button", { name: "Eliminar cupón" }));
  await waitFor(() => expect(cambio()).toMatchObject({ metodo: "DELETE", ruta: "/admin/cupones/2" }));
});
