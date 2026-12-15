import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Estadisticas from "./Estadisticas.jsx";

const DATOS = {
  criterio: "unidades entregadas", limite: 5, desde: null, hasta: null,
  resumen: { ventas_entregadas: 1234500, pedidos_totales: 9, pedidos_entregados: 6, ticket_promedio: 205750, unidades_entregadas: 14 },
  productos: [
    { posicion: 1, producto_id: 1, nombre: "Pamplona", categoria: "Clásicas", unidades: 8, pedidos: 4, ingresos: 600000 },
    { posicion: 2, producto_id: 2, nombre: "Diablo", categoria: "Picantes", unidades: 1, pedidos: 1, ingresos: 40900 },
  ],
};
let llamadas;
function simular(respuesta) {
  llamadas = [];
  globalThis.fetch = vi.fn(async (url) => { llamadas.push(String(url).replace(/^.*\/api\/v1/, "")); return respuesta; });
}
const ok = (datos) => ({ ok: true, status: 200, json: async () => datos });
const error = (status, mensaje) => ({ ok: false, status, json: async () => ({ error: { codigo: "X", mensaje, detalles: [] } }) });
afterEach(() => vi.restoreAllMocks());

test("muestra los 4 indicadores y el top 5 con datos reales del servidor", async () => {
  simular(ok(DATOS));
  render(<Estadisticas />);
  expect(await screen.findByText("Ventas entregadas")).toBeInTheDocument();
  expect(llamadas[0]).toBe("/admin/estadisticas/productos-mas-vendidos?limite=5");
  expect(screen.getByText("6 de 9")).toBeInTheDocument();
  expect(screen.getByText("14")).toBeInTheDocument();
  const top = screen.getByRole("list");
  expect(within(top).getAllByRole("listitem")).toHaveLength(2);
  expect(within(top).getByText("8 unidades")).toBeInTheDocument();
  expect(within(top).getByText("1 unidad")).toBeInTheDocument();
  expect(screen.getByLabelText("Puesto 1")).toBeInTheDocument();
});

test("no tiene controles de demostración ni destacados inventados", async () => {
  simular(ok(DATOS));
  render(<Estadisticas />);
  await screen.findByText("Ventas entregadas");
  expect(screen.queryByText(/demo|destacad|simula/i)).not.toBeInTheDocument();
});

test("estado vacío cuando no hay pedidos entregados", async () => {
  simular(ok({ ...DATOS, resumen: { ventas_entregadas: 0, pedidos_totales: 2, pedidos_entregados: 0, ticket_promedio: 0, unidades_entregadas: 0 }, productos: [] }));
  render(<Estadisticas />);
  expect(await screen.findByText("Aún no hay ventas que mostrar")).toBeInTheDocument();
  expect(screen.queryByText("Ventas entregadas")).not.toBeInTheDocument();
});

test("estado de carga", () => {
  globalThis.fetch = vi.fn(() => new Promise(() => {}));
  render(<Estadisticas />);
  expect(screen.getByText("Cargando estadísticas…")).toBeInTheDocument();
});

test("error del servidor con Reintentar, y 403 con mensaje propio", async () => {
  simular(error(500, "Falló la consulta"));
  const { unmount } = render(<Estadisticas />);
  expect(await screen.findByText("No pudimos cargar las estadísticas")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(llamadas.length).toBeGreaterThan(1);
  unmount();
  simular(error(403, "No tienes permiso"));
  render(<Estadisticas />);
  expect(await screen.findByText("Solo el administrador ve las estadísticas")).toBeInTheDocument();
});
