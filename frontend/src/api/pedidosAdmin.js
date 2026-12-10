/** Tablero de pedidos del personal (T3-07, HU-07). EMPLEADO y ADMIN.
 *  Contratos del Sprint 3 ya publicados por backend: GET /pedidos, GET /pedidos/{id}, PATCH /pedidos/{id}/estado. */
import { pedirJson } from "./cliente.js";

export function listarPedidos({ estado, desde, hasta, limite = 200, signal } = {}) {
  const q = new URLSearchParams();
  if (estado) q.set("estado", estado);
  if (desde) q.set("desde", desde);
  if (hasta) q.set("hasta", hasta);
  q.set("limite", String(limite));
  return pedirJson(`/pedidos?${q}`, { signal, conToken: true });
}
export const detallePedido = (id, opts = {}) => pedirJson(`/pedidos/${id}`, { ...opts, conToken: true });
export const cambiarEstadoPedido = (id, estado) => pedirJson(`/pedidos/${id}/estado`, { metodo: "PATCH", cuerpo: { estado }, conToken: true });
