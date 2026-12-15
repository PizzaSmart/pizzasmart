import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CategoriasAdmin from "./CategoriasAdmin.jsx";
import { ToastProvider } from "../../context/Toast.jsx";

const CATS = () => [
  { id: 1, nombre: "Clásicas", descripcion: "Las de siempre", orden: 1, activo: true, total_productos: 3 },
  { id: 2, nombre: "Postres", descripcion: null, orden: 5, activo: true, total_productos: 0 },
];
let llamadas;
function simular({ cats = CATS(), respuestas = {} } = {}) {
  llamadas = [];
  globalThis.fetch = vi.fn(async (url, init = {}) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, "");
    const metodo = init.method ?? "GET";
    llamadas.push({ ruta, metodo, cuerpo: init.body ? JSON.parse(init.body) : null });
    const r = respuestas[`${metodo} ${ruta}`];
    if (r) return r;
    if (metodo === "GET") return { ok: true, status: 200, json: async () => cats };
    if (metodo === "DELETE") return { ok: true, status: 204, json: async () => null };
    return { ok: true, status: 200, json: async () => ({}) };
  });
}
const abrir = () => render(<ToastProvider><CategoriasAdmin /></ToastProvider>);
const error = (status, codigo, mensaje, detalles = []) => ({ ok: false, status, json: async () => ({ error: { codigo, mensaje, detalles } }) });
afterEach(() => vi.restoreAllMocks());

test("tabla con cantidad de productos y estados legibles", async () => {
  simular();
  abrir();
  const fila = (await screen.findByText("Clásicas")).closest("tr");
  expect(within(fila).getByText("3")).toBeInTheDocument();
  expect(within(fila).getByText("Activo")).toBeInTheDocument();
});

test("Eliminar está deshabilitado con el motivo visible cuando hay productos", async () => {
  simular();
  abrir();
  const boton = await screen.findByRole("button", { name: "Eliminar Clásicas" });
  expect(boton).toBeDisabled();
  expect(screen.getByText("No se puede eliminar: tiene 3 productos. Desactívala o muévelos.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Eliminar Postres" })).toBeEnabled();
});

test("elimina una categoría vacía con segundo paso de confirmación", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Eliminar Postres" }));
  expect(llamadas.some((l) => l.metodo === "DELETE")).toBe(false);
  await userEvent.click(screen.getByRole("button", { name: "¿Seguro? Eliminar" }));
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "DELETE")?.ruta).toBe("/admin/categorias/2"));
});

test("crear: valida antes de enviar y luego manda el cuerpo correcto", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "+ Nueva categoría" }));
  await userEvent.click(screen.getByRole("button", { name: "Crear categoría" }));
  expect(await screen.findByText("Escribe el nombre de la categoría.")).toBeInTheDocument();
  expect(llamadas.some((l) => l.metodo === "POST")).toBe(false);
  await userEvent.type(screen.getByLabelText("Nombre *"), "Bebidas");
  await userEvent.type(screen.getByLabelText("Orden en el menú"), "9");
  await userEvent.click(screen.getByRole("button", { name: "Crear categoría" }));
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "POST")?.cuerpo).toEqual({ nombre: "Bebidas", descripcion: null, orden: 9, activo: true }));
});

test("nombre repetido: lo avisa junto al campo sin llamar al servidor", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "+ Nueva categoría" }));
  await userEvent.type(screen.getByLabelText("Nombre *"), "postres");
  await userEvent.click(screen.getByRole("button", { name: "Crear categoría" }));
  expect(await screen.findByText("Ya existe una categoría con ese nombre.")).toBeInTheDocument();
  expect(llamadas.some((l) => l.metodo === "POST")).toBe(false);
});

test("un 409 del servidor se pinta junto al nombre y no cierra el formulario", async () => {
  simular({ respuestas: { "POST /admin/categorias": error(409, "CONFLICTO", "Ya existe una categoría con ese nombre.") } });
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "+ Nueva categoría" }));
  await userEvent.type(screen.getByLabelText("Nombre *"), "Bebidas");
  await userEvent.click(screen.getByRole("button", { name: "Crear categoría" }));
  expect(await screen.findByText("Ya existe una categoría con ese nombre.")).toBeInTheDocument();
  expect(screen.getByLabelText("Nombre *")).toHaveValue("Bebidas");
});

test("renombrar manda un PUT con la categoría completa", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Editar Postres" }));
  const nombre = screen.getByLabelText("Nombre *");
  await userEvent.clear(nombre);
  await userEvent.type(nombre, "Dulces");
  await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "PUT")).toMatchObject({ ruta: "/admin/categorias/2", cuerpo: { nombre: "Dulces", descripcion: null, orden: 5, activo: true } }));
});

test("desactivar conserva los demás campos", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Desactivar Clásicas" }));
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "PUT")?.cuerpo).toEqual({ nombre: "Clásicas", descripcion: "Las de siempre", orden: 1, activo: false }));
});

test("estados de error y vacío", async () => {
  simular({ respuestas: { "GET /admin/categorias": error(500, "ERROR_INTERNO", "Falló") } });
  const { unmount } = abrir();
  expect(await screen.findByText("No pudimos cargar las categorías")).toBeInTheDocument();
  unmount();
  simular({ cats: [] });
  abrir();
  expect(await screen.findByText("Todavía no hay categorías")).toBeInTheDocument();
});
