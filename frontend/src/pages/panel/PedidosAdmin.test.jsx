import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PedidosAdmin from "./PedidosAdmin.jsx";
import { ToastProvider } from "../../context/Toast.jsx";

const ahora = Date.now();
const ped = (id, estado, mins) => ({ id, codigo: `PS-${id}`, estado, nombre_cliente: `Cliente ${id}`, creado_en: new Date(ahora - mins * 60000).toISOString(), actualizado_en: new Date(ahora).toISOString(), tipo_entrega: "RECOGER", total: 40000, unidades: 2 });
let llamadas;
function simular(pedidos, patch) {
  llamadas = [];
  globalThis.fetch = vi.fn(async (url, init = {}) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, "");
    const metodo = init.method ?? "GET";
    llamadas.push({ ruta, metodo, cuerpo: init.body ? JSON.parse(init.body) : null });
    if (metodo === "PATCH") return patch ?? { ok: true, status: 200, json: async () => ({}) };
    if (/^\/pedidos\/\d+$/.test(ruta)) return { ok: true, status: 200, json: async () => ({ ...pedidos[0], costo_envio: 0, descuento: 0, items: [{ nombre: "Margarita", variante: "Mediana", cantidad: 2, precio_unitario_historico: 20000 }] }) };
    return { ok: true, status: 200, json: async () => pedidos };
  });
}
const abrir = () => render(<ToastProvider><PedidosAdmin /></ToastProvider>);
afterEach(() => vi.restoreAllMocks());

test("muestra tres columnas con contadores", async () => {
  simular([ped(1, "PENDIENTE", 5), ped(2, "EN_PREPARACION", 20), ped(3, "ENTREGADO", 90)]);
  abrir();
  expect(await screen.findByText("PS-1")).toBeInTheDocument();
  for (const n of ["Pendiente", "En preparación", "Entregado"]) expect(screen.getByRole("region", { name: n })).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Pendiente" })).getByText("PS-1")).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Entregado" })).queryByRole("button", { name: /Marcar|Iniciar/ })).toBeNull();
});

test("avanza un paso con PATCH y recarga", async () => {
  simular([ped(1, "PENDIENTE", 5)]);
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Iniciar preparación" }));
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "PATCH")).toBeTruthy());
  expect(llamadas.find((l) => l.metodo === "PATCH")).toMatchObject({ ruta: "/pedidos/1/estado", cuerpo: { estado: "EN_PREPARACION" } });
});

test("409 TRANSICION_INVALIDA muestra un aviso claro", async () => {
  simular([ped(1, "PENDIENTE", 5)], { ok: false, status: 409, json: async () => ({ error: { codigo: "TRANSICION_INVALIDA", mensaje: "x", detalles: [{ estado_actual: "ENTREGADO", estado_siguiente: "EN_PREPARACION" }] } }) });
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Iniciar preparación" }));
  expect(await screen.findByText(/ya estaba en «Entregado»/)).toBeInTheDocument();
});

test("abre el detalle del pedido", async () => {
  simular([ped(1, "PENDIENTE", 5)]);
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Ver detalle del pedido PS-1" }));
  expect(await screen.findByText("2× Margarita · Mediana")).toBeInTheDocument();
});

test("sin pedidos muestra el estado vacío", async () => {
  simular([]);
  abrir();
  expect(await screen.findByText("Todavía no hay pedidos")).toBeInTheDocument();
});
