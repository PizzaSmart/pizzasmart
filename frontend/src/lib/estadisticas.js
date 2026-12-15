/** Lógica pura de la pestaña Estadísticas (T4-39). */
import { precio } from "./formato.js";

/** Los cinco indicadores, con el texto exacto que se muestra. `resumen` viene del servidor. */
export function indicadores(resumen = {}) {
  const r = { ventas_entregadas: 0, pedidos_totales: 0, pedidos_entregados: 0, ticket_promedio: 0, unidades_entregadas: 0, ...resumen };
  return [
    { id: "ventas", titulo: "Ventas entregadas", valor: precio(r.ventas_entregadas), nota: "Suma de pedidos «Entregado» (con envío y descuento)" },
    { id: "pedidos", titulo: "Pedidos", valor: `${r.pedidos_entregados} de ${r.pedidos_totales}`, nota: "Entregados de los pedidos totales" },
    { id: "ticket", titulo: "Ticket promedio", valor: precio(r.ticket_promedio), nota: "Ventas entregadas ÷ pedidos entregados" },
    { id: "unidades", titulo: "Unidades entregadas", valor: String(r.unidades_entregadas), nota: "Todas las pizzas entregadas" },
  ];
}

/** Top ya ordenado por el servidor; se añade el ancho de barra (% del primero, mínimo 4 %). */
export function prepararTop(productos = []) {
  const max = productos[0]?.unidades ?? 0;
  return productos.map((p, i) => ({ ...p, posicion: p.posicion ?? i + 1, porcentaje: max ? Math.max(4, Math.round((p.unidades / max) * 100)) : 0 }));
}
export const textoUnidades = (n) => `${n} ${n === 1 ? "unidad" : "unidades"}`;
/** Sin pedidos entregados no hay nada que medir (el servidor responde 200 con ceros). */
export const estaVacio = (datos) => !datos || (datos.resumen?.pedidos_entregados ?? 0) === 0;
