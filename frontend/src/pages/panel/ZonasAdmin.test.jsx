import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ZonasAdmin from "./ZonasAdmin.jsx";
import { ToastProvider } from "../../context/Toast.jsx";

const ZONAS = () => [
  { id: 1, nombre: "Zona cercana", km_min: "0.0", km_max: "3.0", precio: "5000.00", activo: true, tiene_pedidos: true },
  { id: 2, nombre: "Zona intermedia", km_min: "3.0", km_max: "6.0", precio: "7500.00", activo: true, tiene_pedidos: false },
];
let llamadas;
function simular({ zonas = ZONAS(), respuestas = {} } = {}) {
  llamadas = [];
  globalThis.fetch = vi.fn(async (url, init = {}) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, "");
    const metodo = init.method ?? "GET";
    llamadas.push({ ruta, metodo, cuerpo: init.body ? JSON.parse(init.body) : null });
    const r = respuestas[`${metodo} ${ruta}`];
    if (typeof r === "function") return r(llamadas.length);
    if (r) return r;
    if (metodo === "GET") return { ok: true, status: 200, json: async () => zonas };
    return { ok: true, status: 200, json: async () => ({}) };
  });
}
const abrir = () => render(<ToastProvider><ZonasAdmin /></ToastProvider>);
const error = (status, codigo, mensaje, detalles = []) => ({ ok: false, status, json: async () => ({ error: { codigo, mensaje, detalles } }) });
afterEach(() => vi.restoreAllMocks());

test("lista las zonas con sus kilómetros y tarifas", async () => {
  simular();
  abrir();
  expect(await screen.findByDisplayValue("Zona cercana")).toBeInTheDocument();
  expect(screen.getAllByLabelText("Tarifa (COP)").map((i) => i.value)).toEqual(["5000", "7500"]);
  expect(screen.getByText("No hay cambios por guardar.")).toBeInTheDocument();
});

test("guarda solo la zona que cambió, con el cuerpo correcto", async () => {
  simular();
  abrir();
  const tarifa = (await screen.findAllByLabelText("Tarifa (COP)"))[0];
  await userEvent.clear(tarifa);
  await userEvent.type(tarifa, "6000");
  await userEvent.click(screen.getByRole("button", { name: "Guardar cambios (1)" }));
  await waitFor(() => expect(llamadas.filter((l) => l.metodo === "PUT")).toHaveLength(1));
  expect(llamadas.find((l) => l.metodo === "PUT")).toMatchObject({ ruta: "/admin/envio/zonas/1", cuerpo: { nombre: "Zona cercana", km_min: 0, km_max: 3, precio: 6000, activo: true } });
  expect(await screen.findByText(/Cambios guardados \(1\)/)).toBeInTheDocument();
});

test("tarifa negativa: muestra el error junto al campo y no guarda", async () => {
  simular();
  abrir();
  const tarifa = (await screen.findAllByLabelText("Tarifa (COP)"))[1];
  await userEvent.clear(tarifa);
  await userEvent.type(tarifa, "-500");
  await userEvent.click(screen.getByRole("button", { name: /Guardar cambios/ }));
  expect(await screen.findByText("La tarifa no puede ser negativa.")).toBeInTheDocument();
  expect(tarifa).toHaveAttribute("aria-invalid", "true");
  expect(llamadas.some((l) => l.metodo !== "GET")).toBe(false);
});

test("zonas que se cruzan: error con el nombre de la otra y no guarda", async () => {
  simular();
  abrir();
  const hasta = (await screen.findAllByLabelText("Km hasta"))[0];
  await userEvent.clear(hasta);
  await userEvent.type(hasta, "4");
  await userEvent.click(screen.getByRole("button", { name: /Guardar cambios/ }));
  expect((await screen.findAllByText(/Se cruza con «Zona intermedia»/)).length).toBeGreaterThan(0);
  expect(llamadas.some((l) => l.metodo !== "GET")).toBe(false);
});

test("agrega una zona nueva y la crea con POST", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "+ Agregar zona" }));
  const nueva = screen.getByRole("group", { name: "Zona nueva" });
  await userEvent.type(within(nueva).getByLabelText("Nombre"), "Zona lejana");
  await userEvent.type(within(nueva).getByLabelText("Km hasta"), "10");
  await userEvent.type(within(nueva).getByLabelText("Tarifa (COP)"), "11000");
  expect(within(nueva).getByLabelText("Km desde")).toHaveValue("6");
  await userEvent.click(screen.getByRole("button", { name: /Guardar cambios/ }));
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "POST")?.cuerpo).toEqual({ nombre: "Zona lejana", km_min: 6, km_max: 10, precio: 11000, activo: true }));
});

test("error del servidor (422) se muestra en la zona y conserva lo escrito", async () => {
  simular({ respuestas: { "PUT /admin/envio/zonas/2": error(422, "DATOS_INVALIDOS", "La zona se cruza con otra zona activa.") } });
  abrir();
  const tarifa = (await screen.findAllByLabelText("Tarifa (COP)"))[1];
  await userEvent.clear(tarifa);
  await userEvent.type(tarifa, "8000");
  await userEvent.click(screen.getByRole("button", { name: /Guardar cambios/ }));
  expect(await screen.findByText("La zona se cruza con otra zona activa.")).toBeInTheDocument();
  await waitFor(() => expect(screen.getAllByLabelText("Tarifa (COP)")[1]).toHaveValue("8000"));
});

test("estado de error al cargar con botón Reintentar", async () => {
  simular({ respuestas: { "GET /admin/envio/zonas": error(500, "ERROR_INTERNO", "Falló") } });
  abrir();
  expect(await screen.findByText("No pudimos cargar las zonas")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
});

test("estado de carga y estado vacío", async () => {
  simular({ zonas: [] });
  abrir();
  expect(screen.getByText("Cargando zonas…")).toBeInTheDocument();
  expect(await screen.findByText("Todavía no hay zonas")).toBeInTheDocument();
});
