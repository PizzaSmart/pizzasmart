import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ErrorBoundary from "./ErrorBoundary.jsx";

let debeFallar = true;
function Pantalla() {
  if (debeFallar) throw new Error("detalle interno secreto");
  return <p>Pantalla sana</p>;
}
beforeEach(() => { debeFallar = true; vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

test("si una pantalla falla muestra un mensaje amable sin detalles técnicos", () => {
  render(<ErrorBoundary resetKey="/"><Pantalla /></ErrorBoundary>);
  expect(screen.getByRole("alert")).toHaveTextContent("Algo salió mal");
  expect(screen.queryByText(/secreto/)).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Volver al inicio" })).toBeInTheDocument();
});

test("el detalle del error va a la consola, no a la pantalla", () => {
  render(<ErrorBoundary resetKey="/"><Pantalla /></ErrorBoundary>);
  expect(console.error).toHaveBeenCalledWith("Error de interfaz:", expect.any(Error), expect.anything());
});

test("«Reintentar» vuelve a dibujar la pantalla cuando el problema pasó", async () => {
  render(<ErrorBoundary resetKey="/"><Pantalla /></ErrorBoundary>);
  debeFallar = false;
  await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(screen.getByText("Pantalla sana")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("si sigue fallando, «Reintentar» vuelve a mostrar el mensaje", async () => {
  render(<ErrorBoundary resetKey="/"><Pantalla /></ErrorBoundary>);
  await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Algo salió mal");
});

test("al navegar a otra ruta (cambia resetKey) se limpia solo", () => {
  const { rerender } = render(<ErrorBoundary resetKey="/menu"><Pantalla /></ErrorBoundary>);
  expect(screen.getByRole("alert")).toBeInTheDocument();
  debeFallar = false;
  rerender(<ErrorBoundary resetKey="/"><Pantalla /></ErrorBoundary>);
  expect(screen.getByText("Pantalla sana")).toBeInTheDocument();
});

test("sin errores no estorba", () => {
  debeFallar = false;
  render(<ErrorBoundary resetKey="/"><Pantalla /></ErrorBoundary>);
  expect(screen.getByText("Pantalla sana")).toBeInTheDocument();
});
