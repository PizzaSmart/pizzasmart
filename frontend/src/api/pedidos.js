import { pedirJson } from "./cliente.js";

/** POST /pedidos (T2-11). Requiere token de CLIENTE.
 *  El servidor recalcula precios y total; `precio_unitario` y `total_esperado` solo sirven para
 *  detectar que el precio cambió mientras el cliente compraba (responde 409). */
export const crearPedido = (pedido) =>
  pedirJson("/pedidos", { metodo: "POST", cuerpo: pedido, conToken: true });
