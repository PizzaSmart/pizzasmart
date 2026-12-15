import { agruparPorEstado, haceCuanto, mensajeTransicion, siguienteEstado, textoAccion } from "./pedidosAdmin.js";

test("solo se avanza un paso", () => {
  expect(siguienteEstado("PENDIENTE")).toBe("EN_PREPARACION");
  expect(siguienteEstado("EN_PREPARACION")).toBe("ENTREGADO");
  expect(siguienteEstado("ENTREGADO")).toBeNull();
  expect(textoAccion("ENTREGADO")).toBeNull();
});

test("agrupa por estado, el más antiguo primero (entregados al revés)", () => {
  const g = agruparPorEstado([
    { id: 1, estado: "PENDIENTE", creado_en: "2026-01-01T10:10:00" }, { id: 2, estado: "PENDIENTE", creado_en: "2026-01-01T10:00:00" },
    { id: 3, estado: "ENTREGADO", creado_en: "2026-01-01T09:00:00" }, { id: 4, estado: "ENTREGADO", creado_en: "2026-01-01T09:30:00" },
  ]);
  expect(g.PENDIENTE.map((p) => p.id)).toEqual([2, 1]);
  expect(g.ENTREGADO.map((p) => p.id)).toEqual([4, 3]);
  expect(g.EN_PREPARACION).toEqual([]);
});

test("haceCuanto", () => {
  const t = Date.parse("2026-01-01T12:00:00Z"); // el servidor manda hora UTC sin «Z»
  expect(haceCuanto("2026-01-01T11:59:40", t)).toBe("ahora mismo");
  expect(haceCuanto("2026-01-01T11:55:00", t)).toBe("hace 5 min");
  expect(haceCuanto("2026-01-01T09:00:00", t)).toBe("hace 3 h");
});

test("mensaje claro para TRANSICION_INVALIDA", () => {
  const e = { esConflicto: true, detalles: [{ estado_actual: "ENTREGADO" }] };
  expect(mensajeTransicion(e)).toMatch(/Entregado/);
  expect(mensajeTransicion({ esProhibido: true })).toMatch(/permiso/);
});
