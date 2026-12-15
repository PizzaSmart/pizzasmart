import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "../context/Toast.jsx";
import { AuthProvider } from "../context/AuthContext.jsx";
import { CartProvider, useCart } from "../context/CartContext.jsx";
import CartDrawer from "./CartDrawer.jsx";
import { restaurar } from "../lib/carrito.js";

const pizza = (id, nombre) => ({ id, nombre, imagen_url: null });
const variante = { id: 2, nombre: "Mediana", precio_total: 30000 };
let ctx;
function Espia() { ctx = useCart(); return null; }

beforeEach(() => {
  globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => [] }));
});
function montar() {
  render(
    <MemoryRouter><ToastProvider><AuthProvider><CartProvider><Espia /><CartDrawer /></CartProvider></AuthProvider></ToastProvider></MemoryRouter>,
  );
}

import { act } from "react";
const poner = (id, nombre) => act(() => { ctx.agregarPizza(pizza(id, nombre), variante); });

test("restaurar: vuelve a su lugar, suma si ya existe y sirve con carrito vacío", () => {
  const a = { clave: "1-2", cantidad: 2 }, b = { clave: "2-2", cantidad: 1 }, c = { clave: "3-2", cantidad: 1 };
  expect(restaurar([a, c], b, 1).map((x) => x.clave)).toEqual(["1-2", "2-2", "3-2"]);
  expect(restaurar([], b, 5)).toEqual([b]);
  expect(restaurar([{ ...a, cantidad: 9 }], a, 0)[0].cantidad).toBe(10);
});

test("Retirar muestra «Deshacer» y devuelve la pizza con su cantidad", async () => {
  montar();
  await poner(1, "Pamplona"); await poner(1, "Pamplona"); await poner(2, "Margarita");
  await userEvent.click(screen.getAllByRole("button", { name: "Retirar" })[0]);
  expect(screen.getByText("Retiraste Pamplona · Mediana")).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Pamplona" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Deshacer" }));
  const titulos = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
  expect(titulos.slice(0, 2)).toEqual(["Pamplona", "Margarita"]);
  expect(ctx.items[0].cantidad).toBe(2);
});

test("si el carrito queda vacío, «Deshacer» sigue disponible", async () => {
  montar();
  await poner(1, "Pamplona");
  await userEvent.click(screen.getByRole("button", { name: "Retirar" }));
  expect(screen.getByText("Tu carrito está vacío")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Deshacer" }));
  expect(ctx.items).toHaveLength(1);
});

test("el aviso de deshacer desaparece a los 6 segundos", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    montar();
    await poner(1, "Pamplona");
    await userEvent.click(screen.getByRole("button", { name: "Retirar" }));
    expect(screen.getByRole("button", { name: "Deshacer" })).toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(6100); });
    expect(screen.queryByRole("button", { name: "Deshacer" })).not.toBeInTheDocument();
  } finally { vi.useRealTimers(); }
});

test("«−» con cantidad 1 avisa «Cantidad mínima» y no quita la pizza", async () => {
  montar();
  await poner(1, "Pamplona");
  await userEvent.click(screen.getByRole("button", { name: "Menos Pamplona Mediana" }));
  expect(screen.getByText("Cantidad mínima")).toBeInTheDocument();
  expect(ctx.items[0].cantidad).toBe(1);
});

test("cupón vacío: pide escribir el código", async () => {
  montar();
  await poner(1, "Pamplona");
  await userEvent.click(screen.getByRole("button", { name: "Aplicar" })); // el campo de cupón siempre está visible (T4-42)
  expect(screen.getByText("Escribe tu código")).toBeInTheDocument();
});

test("si falla la actualización de precios, el carrito se conserva y se puede reintentar", async () => {
  montar();
  await poner(1, "Pamplona");
  globalThis.fetch = vi.fn(async () => { throw new TypeError("Failed to fetch"); });
  await act(async () => { await ctx.reconciliarPrecios(); });
  expect(await screen.findByText("No pudimos actualizar tu carrito")).toBeInTheDocument();
  expect(ctx.items).toHaveLength(1);
  globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ id: 1, disponible: true, variantes: [{ id: 2, precio_total: 30000 }] }) }));
  await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  await vi.waitFor(() => expect(screen.queryByText("No pudimos actualizar tu carrito")).not.toBeInTheDocument());
});
