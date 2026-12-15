import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import UsuariosAdmin from "./UsuariosAdmin.jsx";
import { ToastProvider } from "../../context/Toast.jsx";

vi.mock("../../context/AuthContext.jsx", () => ({ useAuth: () => ({ usuario: { id: 3, nombre: "Andrea Mora", rol: "ADMIN" } }) }));

const USUARIOS = () => [
  { id: 3, nombre: "Andrea Mora", email: "admin@pizzasmart.co", rol: "ADMIN", activo: true, creado_en: "2026-12-01T10:00:00" },
  { id: 2, nombre: "Carlos Ibarra", email: "empleado@pizzasmart.co", rol: "EMPLEADO", activo: true, creado_en: "2026-12-01T10:00:00" },
  { id: 1, nombre: "Camila Rojas", email: "cliente@pizzasmart.co", rol: "CLIENTE", activo: false, creado_en: "2026-12-01T10:00:00" },
];
let llamadas;
function simular({ usuarios = USUARIOS(), respuestas = {} } = {}) {
  llamadas = [];
  globalThis.fetch = vi.fn(async (url, init = {}) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, "");
    const metodo = init.method ?? "GET";
    llamadas.push({ ruta, metodo, cuerpo: init.body ? JSON.parse(init.body) : null });
    const r = respuestas[`${metodo} ${ruta}`];
    if (r) return r;
    if (metodo === "GET") return { ok: true, status: 200, json: async () => usuarios };
    return { ok: true, status: 200, json: async () => ({}) };
  });
}
const abrir = () => render(<ToastProvider><UsuariosAdmin /></ToastProvider>);
const error = (status, codigo, mensaje, detalles = []) => ({ ok: false, status, json: async () => ({ error: { codigo, mensaje, detalles } }) });
afterEach(() => vi.restoreAllMocks());

test("tabla con rol legible, etiqueta accesible «Rol de …» y estado", async () => {
  simular();
  abrir();
  expect(await screen.findByText("Carlos Ibarra")).toBeInTheDocument();
  const selector = screen.getByRole("combobox", { name: "Rol de Carlos Ibarra" });
  expect(selector).toHaveValue("EMPLEADO");
  expect(within(selector).getByRole("option", { name: "Administrador" })).toBeInTheDocument();
  expect(screen.getByText("Inactivo")).toBeInTheDocument();
  expect(screen.queryByText(/password|hash/i)).not.toBeInTheDocument();
});

test("cambiar el rol de otra persona manda un PATCH con el rol", async () => {
  simular();
  abrir();
  await userEvent.selectOptions(await screen.findByRole("combobox", { name: "Rol de Carlos Ibarra" }), "ADMIN");
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "PATCH")).toMatchObject({ ruta: "/admin/usuarios/2", cuerpo: { rol: "ADMIN" } }));
});

test("tu propia cuenta no se puede degradar ni desactivar y lo dice", async () => {
  simular();
  abrir();
  expect(await screen.findByRole("combobox", { name: "Rol de Andrea Mora" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Desactivar a Andrea Mora" })).toBeDisabled();
  expect(screen.getByText("No puedes cambiar tu propio rol ni desactivar tu cuenta.")).toBeVisible();
});

test("desactivar y activar a otras personas", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Desactivar a Carlos Ibarra" }));
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "PATCH")?.cuerpo).toEqual({ activo: false }));
  await userEvent.click(screen.getByRole("button", { name: "Activar a Camila Rojas" }));
  await waitFor(() => expect(llamadas.filter((l) => l.metodo === "PATCH")[1]).toMatchObject({ ruta: "/admin/usuarios/1", cuerpo: { activo: true } }));
});

test("un error del servidor al cambiar se muestra con «Entendido»", async () => {
  simular({ respuestas: { "PATCH /admin/usuarios/2": error(409, "CONFLICTO", "No puedes desactivar tu propia cuenta.") } });
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "Desactivar a Carlos Ibarra" }));
  expect(await screen.findByText("No puedes desactivar tu propia cuenta.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Entendido" })).toBeInTheDocument();
});

test("alta: valida todos los campos junto a cada uno y no envía", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "+ Crear empleado o administrador" }));
  await userEvent.type(screen.getByLabelText("Correo *"), "sin-arroba");
  await userEvent.type(screen.getByLabelText("Contraseña temporal *"), "corta");
  await userEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
  expect(await screen.findByText("Escribe el nombre.")).toBeInTheDocument();
  expect(screen.getByText("Escribe un correo válido, por ejemplo nombre@pizzasmart.co.")).toBeInTheDocument();
  expect(screen.getByText("Usa al menos 8 caracteres.")).toBeInTheDocument();
  expect(llamadas.some((l) => l.metodo === "POST")).toBe(false);
});

test("alta válida manda nombre, correo en minúsculas, clave y rol", async () => {
  simular();
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "+ Crear empleado o administrador" }));
  await userEvent.type(screen.getByLabelText("Nombre *"), "Nora Páez");
  await userEvent.type(screen.getByLabelText("Correo *"), "Nora@Pizzasmart.co");
  await userEvent.selectOptions(screen.getByLabelText("Rol *"), "ADMIN");
  await userEvent.type(screen.getByLabelText("Contraseña temporal *"), "Temporal123");
  await userEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
  await waitFor(() => expect(llamadas.find((l) => l.metodo === "POST")?.cuerpo).toEqual({ nombre: "Nora Páez", email: "nora@pizzasmart.co", password: "Temporal123", rol: "ADMIN" }));
});

test("correo repetido (409) se muestra junto al correo", async () => {
  simular({ respuestas: { "POST /admin/usuarios": error(409, "CONFLICTO", "Ya existe una cuenta con ese correo.") } });
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: "+ Crear empleado o administrador" }));
  await userEvent.type(screen.getByLabelText("Nombre *"), "Nora");
  await userEvent.type(screen.getByLabelText("Correo *"), "nora@pizzasmart.co");
  await userEvent.type(screen.getByLabelText("Contraseña temporal *"), "Temporal123");
  await userEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
  expect(await screen.findByText("Ya existe una cuenta con ese correo.")).toBeInTheDocument();
});

test("estados de carga, error y 403", async () => {
  simular({ respuestas: { "GET /admin/usuarios": error(403, "SIN_PERMISO", "No tienes permiso") } });
  abrir();
  expect(screen.getByText("Cargando usuarios…")).toBeInTheDocument();
  expect(await screen.findByText("Solo el administrador gestiona los usuarios")).toBeInTheDocument();
});
