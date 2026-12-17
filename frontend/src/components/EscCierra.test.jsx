import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import Header from "./Header.jsx";
import { AuthProvider } from "../context/AuthContext.jsx";
import { CartProvider } from "../context/CartContext.jsx";
import { ToastProvider } from "../context/Toast.jsx";
import CartDrawer from "./CartDrawer.jsx";

function montar() {
  return render(
    <MemoryRouter><ToastProvider><AuthProvider><CartProvider><Header /><CartDrawer /></CartProvider></AuthProvider></ToastProvider></MemoryRouter>,
  );
}

describe("Escape y menú móvil", () => {
  it("el carrito se cierra con Escape", async () => {
    montar();
    await userEvent.click(screen.getByRole("button", { name: /Carrito/ }));
    const panel = screen.getByLabelText("Tu pedido", { selector: "aside", hidden: true });
    expect(panel).toHaveClass("open");
    await userEvent.keyboard("{Escape}");
    expect(panel).not.toHaveClass("open");
  });
  it("el menú móvil ofrece «Registrarse» a quien no ha entrado", () => {
    montar();
    expect(screen.getAllByRole("button", { name: "Registrarse" }).length).toBe(2); // cabecera + menú móvil
  });
});
