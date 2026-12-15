/** Lógica pura del panel de más vendidas (T4-08). */
export const LIMITE_TOP = 5;

/** Unifica la respuesta del servidor: `unidades_entregadas` pasa a `unidades` y `tipo` queda siempre definido. */
export function normalizarRanking(datos) {
  const crudo = Array.isArray(datos) ? { tipo: "MAS_VENDIDAS", items: datos } : (datos ?? {});
  const items = (crudo.items ?? []).map((i) => ({ ...i, unidades: i.unidades ?? i.unidades_entregadas ?? null }));
  return { tipo: crudo.tipo ?? "MAS_VENDIDAS", mensaje: crudo.mensaje ?? null, aviso: crudo.aviso ?? null, items };
}

/** Destacados de la casa (sin ventas entregadas): se muestran tal cual, sin puesto ni barras. */
export const prepararDestacadas = (items = [], limite = LIMITE_TOP) => items.slice(0, limite).map((i, k) => ({ ...i, posicion: k + 1, porcentaje: 0 }));

/** Ordena por unidades (empate: más ingresos, luego nombre), recorta a 5 y calcula posición y ancho de barra (% del primero). */
export function prepararTop(items = [], limite = LIMITE_TOP) {
  const validos = items.filter((i) => Number(i.unidades) > 0);
  const orden = [...validos].sort((a, b) => b.unidades - a.unidades || (b.ingresos ?? 0) - (a.ingresos ?? 0) || String(a.nombre).localeCompare(String(b.nombre), "es"));
  const top = orden.slice(0, limite);
  const max = top[0]?.unidades ?? 0;
  return top.map((i, k) => ({ ...i, posicion: k + 1, porcentaje: max ? Math.max(4, Math.round((i.unidades / max) * 100)) : 0 }));
}

export const totalUnidades = (top) => top.reduce((s, i) => s + i.unidades, 0);
export const totalIngresos = (top) => top.reduce((s, i) => s + (i.ingresos ?? 0), 0);
export const textoUnidades = (n) => `${n} ${n === 1 ? "unidad" : "unidades"}`;
