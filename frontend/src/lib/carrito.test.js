import { actualizarPrecios, agregar, cambiarCantidad, MAX_POR_VARIANTE, MSJ_LIMITE, quitar, subtotal, totalUnidades } from "./carrito.js";

const pizza = { productoId: 1, varianteId: 2, nombre: "Pamplona", tamano: "Mediana", precio: 38900, imagen: null };

test("agrega una pizza nueva con cantidad 1 y suma si se repite", () => {
  let r = agregar([], pizza);
  expect(r.items).toHaveLength(1);
  expect(r.items[0].cantidad).toBe(1);
  r = agregar(r.items, pizza);
  expect(r.items[0].cantidad).toBe(2);
  expect(r.error).toBeNull();
});

test("la misma pizza en otro tamaño es otra línea", () => {
  const r = agregar(agregar([], pizza).items, { ...pizza, varianteId: 3, tamano: "Grande", precio: 48600 });
  expect(r.items).toHaveLength(2);
});

test("límite de 10 unidades por variante (HU-03)", () => {
  let items = [];
  for (let i = 0; i < MAX_POR_VARIANTE; i++) items = agregar(items, pizza).items;
  expect(items[0].cantidad).toBe(10);
  const r = agregar(items, pizza);
  expect(r.items[0].cantidad).toBe(10);
  expect(r.error).toBe(MSJ_LIMITE);
  expect(cambiarCantidad(items, items[0].clave, 1).error).toBe(MSJ_LIMITE);
});

test("la cantidad nunca baja de 1 y se puede retirar la línea", () => {
  const { items } = agregar([], pizza);
  expect(cambiarCantidad(items, items[0].clave, -1).items[0].cantidad).toBe(1);
  expect(quitar(items, items[0].clave)).toEqual([]);
});

test("subtotal y unidades", () => {
  let items = agregar([], pizza).items;
  items = agregar(items, pizza).items;
  items = agregar(items, { ...pizza, varianteId: 3, precio: 48600 }).items;
  expect(totalUnidades(items)).toBe(3);
  expect(subtotal(items)).toBe(38900 * 2 + 48600);
});

test("actualizarPrecios informa solo lo que cambió", () => {
  const { items } = agregar([], pizza);
  const r = actualizarPrecios(items, { "1-2": 40900 });
  expect(r.items[0].precio).toBe(40900);
  expect(r.cambios).toEqual([{ clave: "1-2", nombre: "Pamplona", tamano: "Mediana", antes: 38900, ahora: 40900 }]);
  expect(actualizarPrecios(items, { "1-2": 38900 }).cambios).toEqual([]);
});
