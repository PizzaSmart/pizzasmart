import { render, screen, within } from "@testing-library/react";
import MasVendidas from "./MasVendidas.jsx";

const fila = (id, nombre, unidades) => ({ producto_id: id, nombre, imagen_url: null, unidades_entregadas: unidades, precio_desde: 30000 });
const respuesta = (items, tipo = "MAS_VENDIDAS", aviso = null) => ({ tipo, mensaje: "ok", aviso, items });
function simular(resp) { globalThis.fetch = vi.fn(async () => resp); }
afterEach(() => vi.restoreAllMocks());

test("muestra el ranking con puesto, nombre, unidades e ingresos (CP-18)", async () => {
  simular({ ok: true, status: 200, json: async () => respuesta([fila(2, "Pamplona", 20), fila(1, "Margarita", 58), fila(3, "Diablo", 1)]) });
  render(<MasVendidas />);
  const lista = await screen.findByRole("list");
  const items = within(lista).getAllByRole("listitem");
  expect(items).toHaveLength(3);
  expect(items[0]).toHaveTextContent("Margarita");
  expect(items[0]).toHaveTextContent("58 unidades");
  expect(items[2]).toHaveTextContent("1 unidad");
  expect(screen.getByLabelText("Puesto 1")).toBeInTheDocument();
});

test("nunca muestra más de cinco aunque el servidor mande más", async () => {
  simular({ ok: true, status: 200, json: async () => respuesta(Array.from({ length: 8 }, (_, i) => fila(i + 1, `P${i + 1}`, 10 + i))) });
  render(<MasVendidas />);
  expect(await within(await screen.findByRole("list")).findAllByRole("listitem")).toHaveLength(5);
});

test("sin ventas: estado vacío explicado", async () => {
  simular({ ok: true, status: 200, json: async () => respuesta([]) });
  render(<MasVendidas />);
  expect(await screen.findByText("Aún no hay ventas que mostrar")).toBeInTheDocument();
});

test("sin pedidos entregados: muestra destacados de la casa con el aviso y sin ranking", async () => {
  simular({ ok: true, status: 200, json: async () => respuesta([{ ...fila(1, "Margarita", null), unidades_entregadas: null, puesto: null }], "DESTACADAS", "Todavía no hay pedidos entregados.") });
  render(<MasVendidas />);
  expect(await screen.findByText("Todavía no hay pedidos entregados.")).toBeInTheDocument();
  const item = within(screen.getByRole("list")).getByRole("listitem");
  expect(item).toHaveTextContent("Margarita");
  expect(item).toHaveTextContent("Desde");
  expect(screen.queryByLabelText("Puesto 1")).not.toBeInTheDocument();
  expect(screen.queryByText(/unidades en el top/)).not.toBeInTheDocument();
});

test("404: avisa que la consulta aún no existe en el servidor", async () => {
  simular({ ok: false, status: 404, json: async () => ({ error: { mensaje: "no" } }) });
  render(<MasVendidas />);
  expect(await screen.findByText("El ranking de ventas aún no está disponible")).toBeInTheDocument();
});

test("403: solo administrador", async () => {
  simular({ ok: false, status: 403, json: async () => ({ error: { codigo: "SIN_PERMISO", mensaje: "x" } }) });
  render(<MasVendidas />);
  expect(await screen.findByText("Solo el administrador ve las estadísticas")).toBeInTheDocument();
});

test("error de red: permite reintentar", async () => {
  globalThis.fetch = vi.fn(async () => { throw new TypeError("Failed to fetch"); });
  render(<MasVendidas />);
  expect(await screen.findByRole("button", { name: "Reintentar" })).toBeInTheDocument();
});
