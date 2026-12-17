import { pizzasMencionadas } from "./asistente.js";

const v = (id, precio, activo = true) => ({ id, nombre: id % 2 ? "Mediana" : "Personal", precio_total: precio, activo });
const CAT = [
  { id: 1, nombre: "Pamplona", disponible: true, ingredientes: [{ nombre: "Chorizo" }], variantes: [v(12, 38900), v(11, 28900)] },
  { id: 4, nombre: "Margarita", disponible: true, ingredientes: [{ nombre: "Fior di latte" }], variantes: [v(41, 32900)] },
  { id: 5, nombre: "Navarra", disponible: false, ingredientes: [], variantes: [v(51, 30000)] },
  { id: 6, nombre: "Diablo", disponible: true, ingredientes: [], variantes: [] },
];

test("devuelve la tarjeta de la pizza nombrada, con el tamaño más económico", () => {
  const [t] = pizzasMencionadas("Te recomiendo la Margarita.", CAT);
  expect(t).toMatchObject({ producto_id: 4, nombre: "Margarita", variante_id: 41, precio_unitario: 32900, cantidad: 1, total: 32900 });
  expect(pizzasMencionadas("la pamplona", CAT)[0]).toMatchObject({ variante_id: 11, precio_unitario: 28900 });
});

test("no cuenta «Pamplona» cuando es la ciudad", () => {
  expect(pizzasMencionadas("Estamos en Pamplona, Norte de Santander.", CAT)).toEqual([]);
  expect(pizzasMencionadas("Somos de Pamplona.", CAT)).toEqual([]);
});

test("ignora pizzas no disponibles o sin tamaños, respeta el orden y el máximo", () => {
  expect(pizzasMencionadas("Navarra y Diablo", CAT)).toEqual([]);
  expect(pizzasMencionadas("Margarita y luego Pamplona", CAT).map((t) => t.nombre)).toEqual(["Margarita", "Pamplona"]);
  expect(pizzasMencionadas("Margarita y Pamplona", CAT, 1)).toHaveLength(1);
  expect(pizzasMencionadas("nada de pizzas", CAT)).toEqual([]);
});

test("usa el tamaño que nombra el texto junto a la pizza", () => {
  const cat = [{ id: 4, nombre: "Margarita", disponible: true, ingredientes: [], variantes: [{ id: 41, nombre: "Personal", precio_total: 22900, activo: true }, { id: 42, nombre: "Familiar", precio_total: 48900, activo: true }] }];
  expect(pizzasMencionadas("Te sirve la Margarita Familiar a $ 48.900.", cat)[0]).toMatchObject({ variante_id: 42, tamano: "Familiar", precio_unitario: 48900 });
  expect(pizzasMencionadas("Te sirve la Margarita.", cat)[0]).toMatchObject({ variante_id: 41 });
});
