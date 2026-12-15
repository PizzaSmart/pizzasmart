import { describe, expect, it } from "vitest";
import { estaVacio, indicadores, prepararTop, textoUnidades } from "./estadisticas.js";

const RESUMEN = { ventas_entregadas: 1234500, pedidos_totales: 9, pedidos_entregados: 6, ticket_promedio: 205750, unidades_entregadas: 14 };

describe("estadisticas", () => {
  it("arma los indicadores con formato de pesos", () => {
    const k = Object.fromEntries(indicadores(RESUMEN).map((i) => [i.id, i.valor]));
    expect(k.pedidos).toBe("6 de 9");
    expect(k.unidades).toBe("14");
    expect(k.ventas).toMatch(/1\.234\.500/);
    expect(k.ticket).toMatch(/205\.750/);
    expect(indicadores(RESUMEN)).toHaveLength(4);
  });
  it("sin resumen usa ceros", () => expect(indicadores().map((i) => i.valor)[1]).toBe("0 de 0"));
  it("barras relativas al primero, con mínimo del 4 %", () => {
    const top = prepararTop([{ producto_id: 1, unidades: 10 }, { producto_id: 2, unidades: 5 }, { producto_id: 3, unidades: 0 }]);
    expect(top.map((p) => p.porcentaje)).toEqual([100, 50, 4]);
    expect(top.map((p) => p.posicion)).toEqual([1, 2, 3]);
    expect(prepararTop([])).toEqual([]);
  });
  it("textos y vacío", () => {
    expect(textoUnidades(1)).toBe("1 unidad"); expect(textoUnidades(3)).toBe("3 unidades");
    expect(estaVacio(null)).toBe(true);
    expect(estaVacio({ resumen: { pedidos_entregados: 0 } })).toBe(true);
    expect(estaVacio({ resumen: RESUMEN })).toBe(false);
  });
});
