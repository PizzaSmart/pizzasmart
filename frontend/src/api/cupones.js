/** Cupones de descuento: administración (solo ADMIN, /admin/cupones) y validación en el carrito. */
import { pedirJson } from "./cliente.js";

export const listarCupones = (opts = {}) => pedirJson("/admin/cupones", { ...opts, conToken: true });
export const crearCupon = (datos) => pedirJson("/admin/cupones", { metodo: "POST", cuerpo: datos, conToken: true });
export const actualizarCupon = (id, cambios) => pedirJson(`/admin/cupones/${id}`, { metodo: "PATCH", cuerpo: cambios, conToken: true });
export const eliminarCupon = (id) => pedirJson(`/admin/cupones/${id}`, { metodo: "DELETE", conToken: true });

/** Porcentaje de descuento del código. Lo decide el servidor: cotiza el carrito con el cupón (422 si no es válido). */
export async function validarCupon(codigo, items) {
  const r = await pedirJson("/pedidos/cotizacion", {
    metodo: "POST",
    cuerpo: {
      tipo_entrega: "RECOGER", // el envío no cambia el descuento
      cupon: codigo,
      items: items.map((i) => ({ producto_id: i.productoId, variante_id: i.varianteId, cantidad: i.cantidad })),
    },
  });
  return r.cupon_porcentaje ?? 0;
}
