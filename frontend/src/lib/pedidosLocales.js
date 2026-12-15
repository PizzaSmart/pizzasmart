import { PEDIDOS_SEMILLA, MODO_DEMO } from "../api/demo.js";
import { aFecha, fechaHoraColombia } from "./formato.js";

/** «Mis pedidos»: el backend del Sprint 2 solo expone POST /pedidos, así que el comprobante se guarda
 *  en este navegador, por cuenta. Cuando exista un GET de pedidos del cliente se reemplaza aquí. */
const clave = (email) => `pizzasmart.pedidos.${email}`;
export const codigoPedido = (id) => `PS-${String(id).padStart(4, "0")}`;
/** Código visible: el que entrega el backend (PS-1001…) o, si no viene, uno derivado del id. */
export const etiquetaPedido = (p) => p.codigo ?? codigoPedido(p.id);
export const ETIQUETA_ESTADO = { PENDIENTE: "Pendiente", EN_PREPARACION: "En preparación", ENTREGADO: "Entregado" };
export const ORDEN_ESTADOS = ["PENDIENTE", "EN_PREPARACION", "ENTREGADO"];

export const fechaCorta = (iso) => fechaHoraColombia(iso);

function leer(email) { try { return JSON.parse(localStorage.getItem(clave(email))) ?? []; } catch { return []; } }

export function listarPedidos(email) {
  const propios = leer(email);
  const semilla = MODO_DEMO && email === "cliente@pizzasmart.co" ? PEDIDOS_SEMILLA : [];
  return [...propios, ...semilla.filter((s) => !propios.some((p) => p.id === s.id))].sort((a, b) => aFecha(b.creado_en) - aFecha(a.creado_en));
}
export function guardarPedido(email, pedido) {
  try { localStorage.setItem(clave(email), JSON.stringify([pedido, ...leer(email).filter((p) => p.id !== pedido.id)])); } catch { /* sin almacenamiento */ }
}
