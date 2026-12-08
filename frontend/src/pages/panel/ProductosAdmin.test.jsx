import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProductosAdmin from "./ProductosAdmin.jsx";
import { ToastProvider } from "../../context/Toast.jsx";

const CATEGORIAS = [{ id: 1, nombre: "Clásicas" }, { id: 2, nombre: "Especiales" }];
const trio = (id, base) => [
  { id: id * 10 + 1, nombre: "Personal", diametro_cm: 25, precio_adicional: -10000, precio_total: base - 10000, activo: true },
  { id: id * 10 + 2, nombre: "Mediana", diametro_cm: 33, precio_adicional: 0, precio_total: base, activo: true },
  { id: id * 10 + 3, nombre: "Familiar", diametro_cm: 40, precio_adicional: 16000, precio_total: base + 16000, activo: true },
];
const producto = (parche = {}) => ({ id: 1, categoria_id: 1, nombre: "Margarita", descripcion: "", imagen_url: null, precio_base: 32900, ingredientes: [], disponible: true, activo: true, tiene_pedidos: true, variantes: trio(1, 32900), ...parche });

let llamadas;
function simular({ productos = [producto()], respuestas = {} } = {}) {
  llamadas = [];
  globalThis.fetch = vi.fn(async (url, init = {}) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, "");
    const metodo = init.method ?? "GET";
    llamadas.push({ ruta, metodo, cuerpo: init.body ? JSON.parse(init.body) : null });
    const r = respuestas[`${metodo} ${ruta}`];
    if (r) return r;
    if (ruta === "/categorias") return { ok: true, status: 200, json: async () => CATEGORIAS };
    if (ruta === "/admin/productos" && metodo === "GET") return { ok: true, status: 200, json: async () => productos };
    return { ok: true, status: 200, json: async () => ({ ...productos[0], nombre: "Guardado" }) };
  });
}
const abrir = () => render(<ToastProvider><ProductosAdmin /></ToastProvider>);
afterEach(() => vi.restoreAllMocks());

test("lista los productos con sus variantes, precios y estado", async () => {
  simular({ productos: [producto(), producto({ id: 2, nombre: "Diablo", activo: false, variantes: trio(2, 40900) })] });
  abrir();
  expect(await screen.findByText("Margarita")).toBeInTheDocument();
  expect(screen.getByText("Mediana $ 32.900")).toBeInTheDocument();
  expect(screen.getByText("Inactivo")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Activar Diablo" })).toBeInTheDocument();
});

test("no envía nada si el formulario es inválido y muestra los errores (CP-17)", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "+ Nuevo producto" }));
  await userEvent.click(screen.getByRole("button", { name: "Crear producto" }));
  expect(await screen.findByText("Escribe el nombre del producto.")).toBeInTheDocument();
  expect(screen.getAllByText("Indica un precio.")).toHaveLength(3);
  expect(llamadas.some((l) => l.metodo === "POST")).toBe(false);
});

test("crea un producto válido y recarga la lista", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "+ Nuevo producto" }));
  const dialogo = screen.getByRole("dialog");
  await userEvent.type(within(dialogo).getByLabelText(/^Nombre/), "Hawaiana");
  const precios = within(dialogo).getAllByLabelText("Precio (COP)");
  await userEvent.type(precios[0], "28000"); await userEvent.type(precios[1], "38000"); await userEvent.type(precios[2], "54000");
  await userEvent.click(within(dialogo).getByRole("button", { name: "Crear producto" }));
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "POST")).toBeTruthy());
  const enviado = llamadas.find((l) => l.metodo === "POST").cuerpo;
  expect(enviado).toMatchObject({ nombre: "Hawaiana", precio_base: 38000 });
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("editar un precio envía el precio nuevo (el carrito lo reconfirma por 409 PRECIO_CAMBIADO, CP-17)", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Editar Margarita" }));
  const mediana = within(screen.getByRole("dialog")).getAllByLabelText("Precio (COP)")[1];
  await userEvent.clear(mediana); await userEvent.type(mediana, "35000");
  await userEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "PUT")).toBeTruthy());
  const put = llamadas.find((l) => l.metodo === "PUT");
  expect(put.ruta).toBe("/admin/productos/1");
  expect(put.cuerpo.precio_base).toBe(35000);
  expect(put.cuerpo.variantes.find((v) => v.id === 12).precio_adicional).toBe(0);
});

test("un error del servidor no cierra el formulario ni borra lo escrito", async () => {
  simular({ respuestas: { "POST /admin/productos": { ok: false, status: 409, json: async () => ({ error: { codigo: "CONFLICTO", mensaje: "Ya existe un producto con ese nombre.", detalles: [{ campo: "nombre", mensaje: "Ya existe un producto con ese nombre." }] } }) } } });
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "+ Nuevo producto" }));
  const dialogo = screen.getByRole("dialog");
  await userEvent.type(within(dialogo).getByLabelText(/^Nombre/), "Margarita");
  for (const c of within(dialogo).getAllByLabelText("Precio (COP)")) await userEvent.type(c, "30000");
  await userEvent.click(within(dialogo).getByRole("button", { name: "Crear producto" }));
  expect((await within(dialogo).findAllByText("Ya existe un producto con ese nombre.")).length).toBeGreaterThan(0);
  expect(within(dialogo).getByLabelText(/^Nombre/)).toHaveValue("Margarita");
});

test("desactivar pide confirmación, avisa que el historial se conserva y no borra", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Desactivar Margarita" }));
  expect(screen.getByText(/el historial de pedidos se conserva/)).toBeInTheDocument();
  expect(llamadas.some((l) => l.metodo === "PATCH")).toBe(false);
  await userEvent.click(screen.getByRole("button", { name: "Desactivar producto" }));
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "PATCH")).toBeTruthy());
  expect(llamadas.find((l) => l.metodo === "PATCH")).toMatchObject({ ruta: "/admin/productos/1", cuerpo: { activo: false } });
  expect(llamadas.some((l) => l.metodo === "DELETE")).toBe(false);
});

test("cancelar la confirmación deja el producto activo", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Desactivar Margarita" }));
  await userEvent.click(screen.getByRole("button", { name: "Mantener activo" }));
  expect(llamadas.some((l) => l.metodo === "PATCH")).toBe(false);
});

test("un empleado (403) ve el aviso de permiso", async () => {
  simular({ respuestas: { "GET /admin/productos": { ok: false, status: 403, json: async () => ({ error: { codigo: "SIN_PERMISO", mensaje: "Sin permiso." } }) } } });
  abrir();
  expect(await screen.findByText("Solo el administrador puede editar el catálogo")).toBeInTheDocument();
});
