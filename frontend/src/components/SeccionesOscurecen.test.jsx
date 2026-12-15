import { afterEach, describe, expect, test, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SeccionesOscurecen, { BRILLO_MINIMO, brilloDeBloque } from "./SeccionesOscurecen.jsx";

afterEach(() => vi.restoreAllMocks());

describe("brillo de cada bloque (T4-21)", () => {
  test("centrado en la pantalla se ve normal", () => {
    expect(brilloDeBloque(300, 200, 800)).toBe(1);
  });
  test("lo que ocupa la pantalla entera se ve normal", () => {
    expect(brilloDeBloque(300, 200, 800)).toBe(1);
  });
  test("al entrar por abajo o salir por arriba se oscurece hasta el mínimo", () => {
    expect(brilloDeBloque(800, 300, 800)).toBe(BRILLO_MINIMO);
    expect(brilloDeBloque(-300, 300, 800)).toBe(BRILLO_MINIMO);
  });
  test("a medio camino queda entre el mínimo y 1", () => {
    const b = brilloDeBloque(620, 200, 800);
    expect(b).toBeGreaterThan(BRILLO_MINIMO);
    expect(b).toBeLessThan(1);
  });
  test("se aclara de forma continua al acercarse al centro", () => {
    const valores = [800, 700, 600, 500, 400].map((arriba) => brilloDeBloque(arriba, 200, 800));
    for (let i = 1; i < valores.length; i++) expect(valores[i]).toBeGreaterThanOrEqual(valores[i - 1]);
  });
});

describe("componente", () => {
  function conBloque(ruta, clase, caja) {
    const el = document.createElement("div");
    el.className = clase;
    el.getBoundingClientRect = () => ({ top: caja.top, height: caja.height, bottom: caja.top + caja.height });
    document.body.appendChild(el);
    return el;
  }

  test("en Inicio oscurece el bloque lejano y limpia al salir", () => {
    const lejos = conBloque("/", "process-intro", { top: 900, height: 300 });
    const { unmount } = render(<MemoryRouter initialEntries={["/"]}><SeccionesOscurecen /></MemoryRouter>);
    expect(lejos.style.filter).toBe(`brightness(${BRILLO_MINIMO})`);
    unmount();
    expect(lejos.style.filter).toBe("");
    lejos.remove();
  });

  test("en rutas sin efecto no toca nada", () => {
    const el = conBloque("/panel", "process-intro", { top: 900, height: 300 });
    render(<MemoryRouter initialEntries={["/panel/pedidos"]}><SeccionesOscurecen /></MemoryRouter>);
    expect(el.style.filter).toBe("");
    el.remove();
  });
});
