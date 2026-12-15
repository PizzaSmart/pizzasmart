import { normalizarRanking, prepararDestacadas, prepararTop, textoUnidades, totalIngresos, totalUnidades } from "./ventas.js";

const v = (nombre, unidades, ingresos = unidades * 1000) => ({ producto_id: nombre.length, nombre, unidades, ingresos });

test("ordena por unidades, recorta a 5 y numera", () => {
  const top = prepararTop([v("A", 3), v("B", 10), v("C", 7), v("D", 1), v("E", 5), v("F", 9), v("G", 2)]);
  expect(top.map((x) => x.nombre)).toEqual(["B", "F", "C", "E", "A"]);
  expect(top.map((x) => x.posicion)).toEqual([1, 2, 3, 4, 5]);
});

test("la barra del primero es 100 % y las demás son proporcionales (mínimo visible)", () => {
  const top = prepararTop([v("A", 100), v("B", 50), v("C", 1)]);
  expect(top.map((x) => x.porcentaje)).toEqual([100, 50, 4]);
});

test("empates: más ingresos primero y luego por nombre", () => {
  const top = prepararTop([v("Zeta", 5, 100), v("Beta", 5, 500), v("Alfa", 5, 500)]);
  expect(top.map((x) => x.nombre)).toEqual(["Alfa", "Beta", "Zeta"]);
});

test("con menos de 5 productos muestra los que haya; sin ventas queda vacío", () => {
  expect(prepararTop([v("A", 2), v("B", 1)])).toHaveLength(2);
  expect(prepararTop([])).toEqual([]);
  expect(prepararTop([v("A", 0)])).toEqual([]);
});

test("totales y texto en singular/plural", () => {
  const top = prepararTop([v("A", 3, 3000), v("B", 1, 1500)]);
  expect(totalUnidades(top)).toBe(4);
  expect(totalIngresos(top)).toBe(4500);
  expect(textoUnidades(1)).toBe("1 unidad");
  expect(textoUnidades(3)).toBe("3 unidades");
});

test("normaliza la respuesta del servidor: unidades_entregadas pasa a unidades", () => {
  const r = normalizarRanking({ tipo: "MAS_VENDIDAS", mensaje: "m", aviso: null, items: [{ nombre: "A", unidades_entregadas: 4 }] });
  expect(r.items[0].unidades).toBe(4);
  expect(normalizarRanking(undefined)).toEqual({ tipo: "MAS_VENDIDAS", mensaje: null, aviso: null, items: [] });
});

test("destacadas: conserva el orden del servidor, máximo 5 y sin barras", () => {
  const d = prepararDestacadas(Array.from({ length: 7 }, (_, i) => ({ nombre: `P${i}`, unidades: null })));
  expect(d).toHaveLength(5);
  expect(d.every((x) => x.porcentaje === 0)).toBe(true);
});
