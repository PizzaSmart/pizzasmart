import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LocalAdmin from "./LocalAdmin.jsx";
import { ToastProvider } from "../../context/Toast.jsx";

vi.mock("../../components/MapaPunto.jsx", () => ({
  default: ({ punto, onPunto }) => (
    <div data-testid="mapa" data-punto={punto ? punto.join(",") : ""}>
      <button type="button" onClick={() => onPunto(7.3761, -72.6483)}>Marcar punto de prueba</button>
      <button type="button" onClick={() => onPunto(4.711, -74.072)}>Marcar fuera de Pamplona</button>
    </div>
  ),
}));

const LOCAL = { nombre: "PizzaSmart", direccion: "Calle 6 # 5-23", latitud: 7.3756, longitud: -72.6479 };
let llamadas;
function simular({ local = LOCAL, respuestas = {} } = {}) {
  llamadas = [];
  globalThis.fetch = vi.fn(async (url, init = {}) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, "");
    const metodo = init.method ?? "GET";
    llamadas.push({ ruta, metodo, cuerpo: init.body ? JSON.parse(init.body) : null });
    const r = respuestas[`${metodo} ${ruta}`];
    if (r) return r;
    if (metodo === "GET") return local ? { ok: true, status: 200, json: async () => local } : { ok: false, status: 404, json: async () => ({ error: { codigo: "NO_ENCONTRADO", mensaje: "El local aún no tiene ubicación." } }) };
    return { ok: true, status: 200, json: async () => ({}) };
  });
}
const abrir = () => render(<ToastProvider><LocalAdmin /></ToastProvider>);
const error = (status, codigo, mensaje, detalles = []) => ({ ok: false, status, json: async () => ({ error: { codigo, mensaje, detalles } }) });
afterEach(() => vi.restoreAllMocks());

test("muestra el nombre, la dirección y el pin del local actual", async () => {
  simular(); abrir();
  expect(await screen.findByDisplayValue("Calle 6 # 5-23")).toBeInTheDocument();
  expect(screen.getByDisplayValue("PizzaSmart")).toBeInTheDocument();
  expect(screen.getByTestId("mapa").dataset.punto).toBe("7.3756,-72.6479");
});

test("sin ubicación guardada muestra el formulario vacío con un aviso", async () => {
  simular({ local: null }); abrir();
  expect(await screen.findByText("Aún no hay ubicación del local")).toBeInTheDocument();
  expect(screen.getByLabelText("Nombre del local *")).toHaveValue("");
});

test("buscar en el mapa pone el pin donde lo encontró el servidor", async () => {
  simular({ respuestas: { "POST /admin/envio/local/buscar": { ok: true, status: 200, json: async () => ({ texto: "Calle 8, Pamplona", latitud: 7.378, longitud: -72.65 }) } } });
  abrir();
  const dir = await screen.findByLabelText("Dirección *");
  await userEvent.clear(dir); await userEvent.type(dir, "Calle 8 # 4-10");
  await userEvent.click(screen.getByRole("button", { name: "Buscar en el mapa" }));
  await waitFor(() => expect(screen.getByTestId("mapa").dataset.punto).toBe("7.378,-72.65"));
  expect(llamadas.find((l) => l.metodo === "POST").cuerpo).toEqual({ direccion: "Calle 8 # 4-10" });
});

test("si la búsqueda no es de Pamplona muestra el motivo y no mueve el pin", async () => {
  simular({ respuestas: { "POST /admin/envio/local/buscar": error(422, "FUERA_DE_CIUDAD", "Esa dirección no está en Pamplona. Solo entregamos en Pamplona.") } });
  abrir();
  await screen.findByDisplayValue("Calle 6 # 5-23");
  await userEvent.click(screen.getByRole("button", { name: "Buscar en el mapa" }));
  expect(await screen.findByText(/no está en Pamplona/)).toBeInTheDocument();
  expect(screen.getByTestId("mapa").dataset.punto).toBe("7.3756,-72.6479");
});

test("guardar manda nombre, dirección y el punto marcado", async () => {
  simular(); abrir();
  await screen.findByDisplayValue("PizzaSmart");
  await userEvent.click(screen.getByRole("button", { name: "Marcar punto de prueba" }));
  await userEvent.click(screen.getByRole("button", { name: "Guardar ubicación" }));
  await waitFor(() => expect(llamadas.some((l) => l.metodo === "PUT")).toBe(true));
  expect(llamadas.find((l) => l.metodo === "PUT").cuerpo).toEqual({ nombre: "PizzaSmart", direccion: "Calle 6 # 5-23", latitud: 7.3761, longitud: -72.6483 });
});

test("un punto fuera de Pamplona no se envía y lo explica junto al mapa", async () => {
  simular(); abrir();
  await screen.findByDisplayValue("PizzaSmart");
  await userEvent.click(screen.getByRole("button", { name: "Marcar fuera de Pamplona" }));
  await userEvent.click(screen.getByRole("button", { name: "Guardar ubicación" }));
  expect(await screen.findByText("El punto debe estar en Pamplona.")).toBeInTheDocument();
  expect(llamadas.some((l) => l.metodo === "PUT")).toBe(false);
});

test("campos vacíos: valida antes de enviar", async () => {
  simular({ local: null }); abrir();
  await screen.findByText("Aún no hay ubicación del local");
  await userEvent.click(screen.getByRole("button", { name: "Guardar ubicación" }));
  expect(screen.getByText("Escribe el nombre del local.")).toBeInTheDocument();
  expect(screen.getByText(/Busca la dirección o toca el mapa/)).toBeInTheDocument();
  expect(llamadas.some((l) => l.metodo === "PUT")).toBe(false);
});

test("un error del servidor al guardar se muestra y se conserva lo escrito", async () => {
  simular({ respuestas: { "PUT /admin/envio/local": error(422, "DATOS_INVALIDOS", "El local debe estar en Pamplona.", [{ campo: "latitud", mensaje: "El punto no está en Pamplona." }]) } });
  abrir();
  await screen.findByDisplayValue("PizzaSmart");
  await userEvent.click(screen.getByRole("button", { name: "Guardar ubicación" }));
  expect(await screen.findByText("No se guardó")).toBeInTheDocument();
  expect(screen.getByDisplayValue("Calle 6 # 5-23")).toBeInTheDocument();
});
