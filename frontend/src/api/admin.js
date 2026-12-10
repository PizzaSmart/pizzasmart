/** Catálogo administrativo (T3-05, HU-06). Solo ADMIN.
 *  El endpoint lo construye backend en T3-09; el formato que espera el frontend está en
 *  docs/sprint3/CONTRATO_FRONTEND_SPRINT3.md. */
import { pedirJson } from "./cliente.js";

/** Todos los productos, también los inactivos, con sus variantes. */
export const listarProductosAdmin = (opts = {}) => pedirJson("/admin/productos", { ...opts, conToken: true });
export const crearProducto = (datos) => pedirJson("/admin/productos", { metodo: "POST", cuerpo: datos, conToken: true });
export const actualizarProducto = (id, datos) => pedirJson(`/admin/productos/${id}`, { metodo: "PUT", cuerpo: datos, conToken: true });
/** Desactivar no borra: el historial de pedidos se conserva. */
export const cambiarActivo = (id, activo) => pedirJson(`/admin/productos/${id}`, { metodo: "PATCH", cuerpo: { activo }, conToken: true });
