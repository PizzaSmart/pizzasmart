/** Lógica pura de la tabla de pedidos del personal (T4-38). Los estados reales son 3: PENDIENTE → EN_PREPARACION → ENTREGADO. */
import { ESTADOS, agruparPorEstado, etiquetaEstado } from "./pedidosAdmin.js";

export const FILTROS = ["TODOS", ...ESTADOS];
export const etiquetaFiltro = (f) => (f === "TODOS" ? "Todos" : etiquetaEstado(f));

/** { TODOS: n, PENDIENTE: n, EN_PREPARACION: n, ENTREGADO: n } */
export function contarPorEstado(pedidos = []) {
  const c = { TODOS: pedidos.length, PENDIENTE: 0, EN_PREPARACION: 0, ENTREGADO: 0 };
  for (const p of pedidos) if (p.estado in c) c[p.estado] += 1;
  return c;
}

/** Orden de atención: primero lo pendiente (el más antiguo arriba), luego lo que está en el horno y al final lo entregado (lo último, arriba). */
export function filtrarYOrdenar(pedidos = [], filtro = "TODOS") {
  const g = agruparPorEstado(pedidos);
  const todos = [...g.PENDIENTE, ...g.EN_PREPARACION, ...g.ENTREGADO];
  return filtro === "TODOS" ? todos : todos.filter((p) => p.estado === filtro);
}

export const textoEntrega = (tipo) => (tipo === "RECOGER" ? "Recoger en el local" : "Domicilio");
export const textoUnidades = (n) => `${n} ${n === 1 ? "pizza" : "pizzas"}`;
/** Mensaje de la tabla vacía según el filtro. */
export const mensajeVacio = (filtro) => (filtro === "TODOS" ? "Todavía no hay pedidos" : `No hay pedidos en «${etiquetaEstado(filtro)}»`);
