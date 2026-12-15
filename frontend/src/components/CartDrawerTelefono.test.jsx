import { act } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "../context/Toast.jsx";
import { AuthProvider } from "../context/AuthContext.jsx";
import { CartProvider, useCart } from "../context/CartContext.jsx";
import CartDrawer from "./CartDrawer.jsx";

const usuario = { id: 1, nombre: "Ana", rol: "CLIENTE", email: "ana@x.co" };
vi.mock("../context/AuthContext.jsx", async (orig) => ({ ...(await orig()), useAuth: () => ({ usuario }) }));

let ctx;
function Espia() { ctx = useCart(); return null; }
beforeEach(() => { globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => [] })); });

async function irAPago() {
  render(<MemoryRouter><ToastProvider><AuthProvider><CartProvider><Espia /><CartDrawer /></CartProvider></AuthProvider></ToastProvider></MemoryRouter>);
  act(() => { ctx.agregarPizza({ id: 1, nombre: "Pamplona", imagen_url: null }, { id: 2, nombre: "Mediana", precio_total: 30000 }); });
  act(() => ctx.setVista("pago"));
}

test("el teléfono de contacto solo acepta números y avisa al escribir letras", async () => {
  await irAPago();
  const campo = screen.getByLabelText(/^Teléfono/);
  await userEvent.type(campo, "300 555ab");
  expect(campo).toHaveValue("300 555");
  expect(screen.getByText("Este campo es solo para números.")).toBeInTheDocument();
});

test("el celular de Nequi solo acepta números", async () => {
  await irAPago();
  await userEvent.click(screen.getByRole("button", { name: "Nequi" }));
  const campo = screen.getByLabelText("Número de celular");
  await userEvent.type(campo, "julian");
  expect(campo).toHaveValue("");
  expect(screen.getByText("Este campo es solo para números.")).toBeInTheDocument();
  await userEvent.type(campo, "3005550198");
  expect(campo).toHaveValue("3005550198");
  expect(screen.queryByText("Este campo es solo para números.")).not.toBeInTheDocument();
});
