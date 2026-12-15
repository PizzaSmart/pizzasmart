import { afterEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Inicio from "./Inicio.jsx";

function simularMovimientoReducido(reducido) {
  window.matchMedia = vi.fn().mockImplementation((consulta) => ({
    matches: reducido && consulta.includes("prefers-reduced-motion"),
    media: consulta, addEventListener() {}, removeEventListener() {},
  }));
}
const verInicio = () => render(<MemoryRouter><Inicio /></MemoryRouter>);

afterEach(() => { delete window.matchMedia; });

describe("cinta animada (T4-20)", () => {
  test("no tiene botón de pausa: se ejecuta sola", () => {
    simularMovimientoReducido(false);
    const { container } = verInicio();
    expect(container.querySelector(".marquee")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /cinta/i })).not.toBeInTheDocument();
  });

  test("con movimiento reducido la cinta tampoco se detiene (no hay clase de pausa)", () => {
    simularMovimientoReducido(true);
    const { container } = verInicio();
    expect(container.querySelector(".marquee")).not.toHaveClass("pausada");
    expect(screen.queryByRole("button", { name: /cinta/i })).not.toBeInTheDocument();
  });
});

describe("aparición de secciones (T4-21)", () => {
  test("sin IntersectionObserver el contenido sigue visible", () => {
    simularMovimientoReducido(false);
    const { container } = verInicio();
    expect(container.querySelector(".aparece-pre")).toBeNull();
    expect(screen.getByText("Tu pizza, sin complicaciones.")).toBeInTheDocument();
  });

  test("con IntersectionObserver las secciones quedan ocultas hasta entrar en pantalla", () => {
    simularMovimientoReducido(false);
    let alVer;
    window.IntersectionObserver = vi.fn().mockImplementation((f) => { alVer = f; return { observe() {}, unobserve() {}, disconnect() {} }; });
    const { container, unmount } = verInicio();
    const proceso = container.querySelector(".process");
    expect(proceso).toHaveClass("aparece-pre");
    alVer([{ isIntersecting: true, target: proceso }]);
    expect(proceso).toHaveClass("aparece-ok");
    unmount();
    delete window.IntersectionObserver;
  });
});
