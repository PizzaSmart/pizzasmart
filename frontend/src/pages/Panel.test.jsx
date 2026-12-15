import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Panel, { opcionesMenu } from "./Panel.jsx";

// Panel con menú lateral (mockup T4-03/T4-04). Se aíslan las pantallas internas: aquí solo importa el menú.
let usuario;
const cerrarSesion = vi.fn();
vi.mock("../context/AuthContext.jsx", () => ({ useAuth: () => ({ usuario, cerrarSesion }) }));
vi.mock("./panel/PedidosAdmin.jsx", () => ({ default: () => <h1>Pantalla pedidos</h1>, pestana: undefined }));
vi.mock("./panel/ProductosAdmin.jsx", () => ({ default: () => <h1>Pantalla productos</h1>, pestana: undefined }));

const montar = (ruta = "/panel") => render(<MemoryRouter initialEntries={[ruta]}><Routes><Route path="/panel/*" element={<Panel />} /></Routes></MemoryRouter>);
beforeEach(() => { cerrarSesion.mockReset(); });

test("el empleado solo ve «Pedidos» en el menú y su nombre con el rol", () => {
  usuario = { nombre: "Carlos Ibarra", rol: "EMPLEADO" };
  montar();
  const menu = screen.getByRole("navigation", { name: "Secciones del panel" });
  expect(menu.querySelectorAll("a")).toHaveLength(1);
  expect(screen.getByRole("link", { name: /Pedidos/ })).toBeInTheDocument();
  expect(screen.getByText("Operación")).toBeInTheDocument();
  expect(screen.getByText("Carlos Ibarra")).toBeInTheDocument();
  expect(screen.getByText("Empleado")).toBeInTheDocument();
  expect(screen.getByText("Pantalla pedidos")).toBeInTheDocument();
});

test("el administrador ve el menú completo en el orden del mockup", () => {
  const nombres = opcionesMenu(true).map((o) => o.etiqueta);
  expect(nombres.slice(0, 2)).toEqual(["Pedidos", "Productos y variantes"]);
  const orden = (n) => nombres.indexOf(n);
  // Las pantallas que existan se ordenan como en el mockup; las que aún no se hayan subido simplemente no están.
  const esperado = ["Categorías", "Costo de envío", "Local", "Cupones", "Estadísticas", "Usuarios y roles"].filter((n) => orden(n) >= 0);
  expect(esperado.map(orden)).toEqual([...esperado.map(orden)].sort((a, b) => a - b));
  expect(opcionesMenu(false).map((o) => o.etiqueta)).toEqual(["Pedidos"]);
});

test("el administrador entra a «Productos y variantes» desde el menú", async () => {
  usuario = { nombre: "Andrea Mora", rol: "ADMIN" };
  montar();
  expect(screen.getByText("Administración")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("link", { name: /Productos y variantes/ }));
  expect(screen.getByText("Pantalla productos")).toBeInTheDocument();
});

test("«Cerrar sesión» cierra la sesión y el panel oculta la cabecera de la tienda mientras está abierto", async () => {
  usuario = { nombre: "Andrea Mora", rol: "ADMIN" };
  const { unmount } = montar();
  expect(document.body.classList.contains("en-panel")).toBe(true);
  await userEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));
  expect(cerrarSesion).toHaveBeenCalledTimes(1);
  unmount();
  expect(document.body.classList.contains("en-panel")).toBe(false);
});
