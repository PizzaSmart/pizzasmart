import { aFecha, ZONA_HORARIA } from "./formato.js";

/** Lógica pura del tablero de pedidos (T3-07). El backend admite 3 estados y un solo paso adelante:
 *  PENDIENTE -> EN_PREPARACION -> ENTREGADO. Cualquier otro salto responde 409 TRANSICION_INVALIDA. */
export const ESTADOS = ["PENDIENTE", "EN_PREPARACION", "ENTREGADO"];

export const ETIQUETA = { PENDIENTE: "Pendiente", EN_PREPARACION: "En preparación", ENTREGADO: "Entregado" };
export const CLASE = { PENDIENTE: "status pending", EN_PREPARACION: "status cooking", ENTREGADO: "status done" };
const SIGUIENTE = { PENDIENTE: "EN_PREPARACION", EN_PREPARACION: "ENTREGADO" };
const ACCION = { PENDIENTE: "Iniciar preparación", EN_PREPARACION: "Marcar entregado" };

export const siguienteEstado = (estado) => SIGUIENTE[estado] ?? null;
export const textoAccion = (estado) => ACCION[estado] ?? null;
export const etiquetaEstado = (estado) => ETIQUETA[estado] ?? estado;

/** Agrupa por estado conservando el orden de llegada (más antiguo primero: se atiende en orden). */
export function agruparPorEstado(pedidos) {
  const grupos = { PENDIENTE: [], EN_PREPARACION: [], ENTREGADO: [] };
  for (const p of pedidos) (grupos[p.estado] ??= []).push(p);
  for (const e of ESTADOS) grupos[e].sort((a, b) => aFecha(a.creado_en) - aFecha(b.creado_en));
  grupos.ENTREGADO.reverse(); // los entregados: el más reciente arriba
  return grupos;
}

/** "hace 5 min", "hace 2 h", o la fecha si pasó más de un día. `ahora` se inyecta para poder probarlo. */
export function haceCuanto(fecha, ahora = Date.now()) {
  const ms = ahora - aFecha(fecha).getTime();
  if (Number.isNaN(ms)) return "";
  const min = Math.max(0, Math.floor(ms / 60000));
  if (min < 1) return "ahora mismo";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  return aFecha(fecha).toLocaleDateString("es-CO", { day: "numeric", month: "short", timeZone: ZONA_HORARIA });
}

/** Mensaje claro para el error de transición (409) y otros fallos al cambiar de estado. */
export function mensajeTransicion(error) {
  if (error?.esConflicto) {
    const d = error.detalles?.[0];
    return d?.estado_actual
      ? `El pedido ya estaba en «${etiquetaEstado(d.estado_actual)}»: alguien lo actualizó antes. Revisa el tablero actualizado.`
      : "El pedido cambió de estado mientras lo mirabas. Revisa el tablero actualizado.";
  }
  if (error?.esProhibido) return "Tu cuenta no tiene permiso para cambiar el estado de pedidos.";
  if (error?.esNoEncontrado) return "El pedido ya no existe.";
  return error?.message ?? "No se pudo cambiar el estado.";
}
