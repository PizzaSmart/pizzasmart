import { describe, expect, it } from "vitest";
import { FILTROS, contarPorEstado, etiquetaFiltro, filtrarYOrdenar, mensajeVacio, textoEntrega, textoUnidades } from "./tablaPedidos.js";

const p = (id, estado, min) => ({ id, estado, creado_en: new Date(Date.UTC(2026, 11, 14, 12, 0) - min * 60000).toISOString() });
const L = [p(1, "ENTREGADO", 100), p(2, "PENDIENTE", 5), p(3, "EN_PREPARACION", 30), p(4, "PENDIENTE", 20), p(5, "ENTREGADO", 50)];

describe("tablaPedidos", () => {
  it("cuenta por estado", () => expect(contarPorEstado(L)).toEqual({ TODOS: 5, PENDIENTE: 2, EN_PREPARACION: 1, ENTREGADO: 2 }));
  it("ordena para atender y filtra", () => {
    expect(filtrarYOrdenar(L).map((x) => x.id)).toEqual([4, 2, 3, 5, 1]);
    expect(filtrarYOrdenar(L, "ENTREGADO").map((x) => x.id)).toEqual([5, 1]);
    expect(filtrarYOrdenar(L, "PENDIENTE").map((x) => x.id)).toEqual([4, 2]);
    expect(filtrarYOrdenar([], "TODOS")).toEqual([]);
  });
  it("textos legibles", () => {
    expect(FILTROS).toEqual(["TODOS", "PENDIENTE", "EN_PREPARACION", "ENTREGADO"]);
    expect(FILTROS.map(etiquetaFiltro)).toEqual(["Todos", "Pendiente", "En preparación", "Entregado"]);
    expect(textoEntrega("RECOGER")).toBe("Recoger en el local");
    expect(textoEntrega("DOMICILIO")).toBe("Domicilio");
    expect(textoUnidades(1)).toBe("1 pizza"); expect(textoUnidades(3)).toBe("3 pizzas");
    expect(mensajeVacio("TODOS")).toBe("Todavía no hay pedidos");
    expect(mensajeVacio("EN_PREPARACION")).toBe("No hay pedidos en «En preparación»");
  });
});
