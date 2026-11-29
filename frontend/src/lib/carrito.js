/** Lógica pura del carrito en memoria (T2-05). Sin React para poder probarla fácil.
 *  Regla (HU-03 / SRS): máximo 10 unidades por variante en cada pedido. */
export const MAX_POR_VARIANTE = 10;
export const MSJ_LIMITE =
  "Límite alcanzado: puedes pedir hasta 10 unidades de cada variante por pedido para que la cocina pueda prepararlo a tiempo.";

export const claveDe = (productoId, varianteId) => `${productoId}-${varianteId}`;

/** Devuelve {items, error}. `error` es un texto para mostrar cuando se topa el límite. */
export function agregar(items, nuevo) {
  const clave = claveDe(nuevo.productoId, nuevo.varianteId);
  const actual = items.find((i) => i.clave === clave);
  if (actual && actual.cantidad >= MAX_POR_VARIANTE) return { items, error: MSJ_LIMITE };
  if (actual) return { items: items.map((i) => (i.clave === clave ? { ...i, cantidad: i.cantidad + 1 } : i)), error: null };
  return { items: [...items, { ...nuevo, clave, cantidad: 1 }], error: null };
}

export function cambiarCantidad(items, clave, delta) {
  const actual = items.find((i) => i.clave === clave);
  if (!actual) return { items, error: null };
  if (actual.cantidad + delta > MAX_POR_VARIANTE) return { items, error: MSJ_LIMITE };
  const cantidad = Math.max(1, actual.cantidad + delta);
  return { items: items.map((i) => (i.clave === clave ? { ...i, cantidad } : i)), error: null };
}

export const quitar = (items, clave) => items.filter((i) => i.clave !== clave);
export const totalUnidades = (items) => items.reduce((s, i) => s + i.cantidad, 0);
export const subtotal = (items) => items.reduce((s, i) => s + i.precio * i.cantidad, 0);

/** Aplica precios nuevos {clave: precio}; devuelve los items y la lista de cambios para avisar al cliente. */
export function actualizarPrecios(items, nuevosPrecios) {
  const cambios = [];
  const actualizados = items.map((i) => {
    const p = nuevosPrecios[i.clave];
    if (p === undefined || p === i.precio) return i;
    cambios.push({ clave: i.clave, nombre: i.nombre, tamano: i.tamano, antes: i.precio, ahora: p });
    return { ...i, precio: p };
  });
  return { items: actualizados, cambios };
}
