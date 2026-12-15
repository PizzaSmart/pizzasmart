import { act } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "../context/Toast.jsx";
import { AuthProvider } from "../context/AuthContext.jsx";
import { CartProvider, useCart } from "../context/CartContext.jsx";
import CartDrawer from "./CartDrawer.jsx";
import { ErrorApi } from "../api/cliente.js";

// T4-42: el cupón del carrito se valida con el servidor (GET /cupones/{codigo}).
let usuario = { id: 1, nombre: "Ana", rol: "CLIENTE", email: "ana@x.co" };
vi.mock("../context/AuthContext.jsx", async (orig) => ({ ...(await orig()), useAuth: () => ({ usuario }) }));
const validarCupon = vi.fn();
vi.mock("../api/cuponCarrito.js", () => ({ validarCupon: (...a) => validarCupon(...a) }));

let ctx;
function Espia() { ctx = useCart(); return null; }
function montar() {
  render(<MemoryRouter><ToastProvider><AuthProvider><CartProvider><Espia /><CartDrawer /></CartProvider></AuthProvider></ToastProvider></MemoryRouter>);
}
beforeEach(() => {
  validarCupon.mockReset();
  usuario = { id: 1, nombre: "Ana", rol: "CLIENTE", email: "ana@x.co" };
  globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => [] }));
});
const poner = () => act(() => { ctx.agregarPizza({ id: 1, nombre: "Pamplona", imagen_url: null }, { id: 2, nombre: "Mediana", precio_total: 30000 }); });
const escribirYAplicar = async (codigo) => {
  await userEvent.type(screen.getByLabelText("Código de cupón"), codigo);
  await userEvent.click(screen.getByRole("button", { name: "Aplicar" }));
};

test("el campo de cupón siempre se ve en el carrito", async () => {
  montar(); await poner();
  expect(screen.getByLabelText("Código de cupón")).toBeInTheDocument();
});

test("cupón válido: pregunta al servidor y aplica el porcentaje que este responde", async () => {
  validarCupon.mockResolvedValue({ codigo: "NAVIDAD25", porcentaje: 25 });
  montar(); await poner();
  await escribirYAplicar("navidad25");
  expect(validarCupon).toHaveBeenCalledWith("navidad25");
  expect(await screen.findByText("Cupón aplicado")).toBeInTheDocument();
  expect(screen.getByText("Tu descuento del 25% ya está en el total.")).toBeInTheDocument();
});

test("cupón que el servidor no conoce (404): «Cupón no válido»", async () => {
  validarCupon.mockRejectedValue(new ErrorApi("no", { status: 404, codigo: "NO_ENCONTRADO" }));
  montar(); await poner();
  await escribirYAplicar("INVENTADO");
  expect(await screen.findByText("Cupón no válido")).toBeInTheDocument();
  expect(screen.queryByText("Cupón aplicado")).not.toBeInTheDocument();
});

test("sin conexión: dice que no pudo verificar y no aplica descuento", async () => {
  validarCupon.mockRejectedValue(new ErrorApi("sin red"));
  montar(); await poner();
  await escribirYAplicar("PIZZA10");
  expect(await screen.findByText("No pudimos verificar el cupón")).toBeInTheDocument();
});

test("sin sesión: pide iniciar sesión y no llama al servidor", async () => {
  usuario = null;
  montar(); await poner();
  await escribirYAplicar("PIZZA10");
  expect(await screen.findByText("Inicia sesión")).toBeInTheDocument();
  expect(validarCupon).not.toHaveBeenCalled();
});

test("al cambiar el código se quita el descuento aplicado", async () => {
  validarCupon.mockResolvedValue({ codigo: "PIZZA10", porcentaje: 10 });
  montar(); await poner();
  await escribirYAplicar("PIZZA10");
  await screen.findByText("Cupón aplicado");
  await userEvent.type(screen.getByLabelText("Código de cupón"), "X");
  expect(screen.queryByText("Cupón aplicado")).not.toBeInTheDocument();
});
