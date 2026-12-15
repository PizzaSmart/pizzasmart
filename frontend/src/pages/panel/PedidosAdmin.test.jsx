import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PedidosAdmin from "./PedidosAdmin.jsx";
import { ToastProvider } from "../../context/Toast.jsx";

const ahora = Date.now();
const ped = (id, estado, mins, extra = {}) => ({ id, codigo: `PS-${id}`, estado, nombre_cliente: `Cliente ${id}`, tipo_entrega: "DOMICILIO", unidades: 2, total: 40000, creado_en: new Date(ahora - mins * 60000).toISOString(), actualizado_en: new Date(ahora).toISOString(), ...extra });
const DETALLE = { cliente: "Camila Rojas", nombre_cliente: "Camila Rojas", telefono: "3005550198", tipo_entrega: "DOMICILIO", direccion_envio: "Calle 106 # 18A–32", costo_envio: 5000, descuento: 0, total: 43900, items: [{ nombre_producto: "Margarita", nombre_variante: "Mediana", cantidad: 2, precio_unitario_historico: 19450 }] };
let llamadas;
function simular(pedidos, { patch, detalle = DETALLE } = {}) {
  llamadas = [];
  globalThis.fetch = vi.fn(async (url, init = {}) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, "");
    const metodo = init.method ?? "GET";
    llamadas.push({ ruta, metodo, cuerpo: init.body ? JSON.parse(init.body) : null });
    if (metodo === "PATCH") return patch ?? { ok: true, status: 200, json: async () => ({}) };
    if (/^\/pedidos\/\d+$/.test(ruta)) return { ok: true, status: 200, json: async () => detalle };
    return { ok: true, status: 200, json: async () => pedidos };
  });
}
const abrir = () => render(<ToastProvider><PedidosAdmin /></ToastProvider>);
afterEach(() => vi.restoreAllMocks());
const lista = () => [ped(1, "PENDIENTE", 5), ped(2, "EN_PREPARACION", 20), ped(3, "ENTREGADO", 90), ped(4, "PENDIENTE", 15)];

test("muestra una tabla con filtros por estado y contadores", async () => {
  simular(lista());
  abrir();
  expect(await screen.findByRole("table", { name: "Tabla de pedidos" })).toBeInTheDocument();
  const filtros = screen.getByRole("group", { name: "Filtrar por estado" });
  expect(within(filtros).getByRole("button", { name: "Todos 4" })).toBeInTheDocument();
  expect(within(filtros).getByRole("button", { name: "Pendiente 2" })).toBeInTheDocument();
  expect(within(filtros).getByRole("button", { name: "En preparación 1" })).toBeInTheDocument();
  expect(within(filtros).getByRole("button", { name: "Entregado 1" })).toBeInTheDocument();
});

test("la tabla va en orden de atención: lo pendiente más antiguo primero, lo entregado al final", async () => {
  simular(lista());
  abrir();
  await screen.findByRole("table");
  const codigos = screen.getAllByRole("row").slice(1).map((f) => within(f).getAllByRole("button")[0].textContent);
  expect(codigos).toEqual(["PS-4", "PS-1", "PS-2", "PS-3"]);
});

test("filtrar por estado deja solo esos pedidos y los estados salen con nombre legible", async () => {
  simular(lista());
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "En preparación 1" }));
  const filas = screen.getAllByRole("row").slice(1);
  expect(filas).toHaveLength(1);
  expect(within(filas[0]).getByText("En preparación")).toBeInTheDocument();
  expect(screen.queryByText("EN_PREPARACION")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "En preparación 1" })).toHaveAttribute("aria-pressed", "true");
});

test("un filtro sin pedidos lo dice", async () => {
  simular([ped(1, "PENDIENTE", 5)]);
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Entregado 0" }));
  expect(screen.getByText("No hay pedidos en «Entregado»")).toBeInTheDocument();
});

test("al elegir un pedido se ve cliente, teléfono, dirección, productos y total", async () => {
  simular(lista());
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Ver detalle del pedido PS-1" }));
  const panel = screen.getByRole("complementary", { name: "Detalle del pedido" });
  expect(await within(panel).findByText("Camila Rojas")).toBeInTheDocument();
  expect(within(panel).getByText("3005550198")).toBeInTheDocument();
  expect(within(panel).getByText("Calle 106 # 18A–32")).toBeInTheDocument();
  expect(within(panel).getByText("2× Margarita · Mediana")).toBeInTheDocument();
  expect(within(panel).getByText(/43\.900/)).toBeInTheDocument();
});

test("un pedido para recoger no muestra dirección de envío", async () => {
  simular([ped(1, "PENDIENTE", 5, { tipo_entrega: "RECOGER" })], { detalle: { ...DETALLE, tipo_entrega: "RECOGER", direccion_envio: "Recoger en local", costo_envio: 0 } });
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Ver detalle del pedido PS-1" }));
  expect(await screen.findByText("Recoge en el local")).toBeInTheDocument();
});

test("avanza un solo paso con PATCH desde la tabla y desde el detalle", async () => {
  simular(lista());
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Iniciar preparación PS-1" }));
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "PATCH")).toMatchObject({ ruta: "/pedidos/1/estado", cuerpo: { estado: "EN_PREPARACION" } }));
  await userEvent.click(screen.getByRole("button", { name: "Ver detalle del pedido PS-2" }));
  const panel = screen.getByRole("complementary", { name: "Detalle del pedido" });
  await userEvent.click(await within(panel).findByRole("button", { name: "Marcar entregado" }));
  await waitFor(() => expect(llamadas.filter((l) => l.metodo === "PATCH")[1]).toMatchObject({ ruta: "/pedidos/2/estado", cuerpo: { estado: "ENTREGADO" } }));
});

test("los entregados no tienen acción", async () => {
  simular([ped(3, "ENTREGADO", 90)]);
  abrir();
  expect(await screen.findByText("Sin acciones")).toBeInTheDocument();
});

test("409 TRANSICION_INVALIDA muestra un aviso claro", async () => {
  simular([ped(1, "PENDIENTE", 5)], { patch: { ok: false, status: 409, json: async () => ({ error: { codigo: "TRANSICION_INVALIDA", mensaje: "x", detalles: [{ estado_actual: "ENTREGADO" }] } }) } });
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Iniciar preparación PS-1" }));
  expect(await screen.findByText(/ya estaba en «Entregado»/)).toBeInTheDocument();
});

test("sin pedidos muestra el estado vacío y error de carga con Reintentar", async () => {
  simular([]);
  const { unmount } = abrir();
  expect(await screen.findByText("Todavía no hay pedidos")).toBeInTheDocument();
  unmount();
  globalThis.fetch = vi.fn(async () => ({ ok: false, status: 500, json: async () => ({ error: { codigo: "X", mensaje: "Falló", detalles: [] } }) }));
  abrir();
  expect(await screen.findByText("No pudimos cargar los pedidos")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
});
