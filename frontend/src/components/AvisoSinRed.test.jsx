import { afterEach, expect, test, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import AvisoSinRed from "./AvisoSinRed.jsx";

function conRed(enLinea) { Object.defineProperty(window.navigator, "onLine", { value: enLinea, configurable: true }); }
afterEach(() => { conRed(true); vi.useRealTimers(); });

test("con red no muestra nada", () => {
  conRed(true);
  const { container } = render(<AvisoSinRed />);
  expect(container).toBeEmptyDOMElement();
});

test("si ya se abre sin red, avisa", () => {
  conRed(false);
  render(<AvisoSinRed />);
  expect(screen.getByRole("status")).toHaveTextContent("Sin conexión a internet");
});

test("avisa al perder la red y confirma al recuperarla, y luego se va", () => {
  vi.useFakeTimers();
  conRed(true);
  render(<AvisoSinRed />);
  act(() => { window.dispatchEvent(new Event("offline")); });
  expect(screen.getByRole("status")).toHaveTextContent("Sin conexión a internet");
  act(() => { window.dispatchEvent(new Event("online")); });
  expect(screen.getByRole("status")).toHaveTextContent("Conexión recuperada");
  act(() => { vi.advanceTimersByTime(3100); });
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});
