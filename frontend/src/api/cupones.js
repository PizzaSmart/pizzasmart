/** Cupones del administrador (T4-35). Contrato: docs/contratos/api_sprint4_cupones.md. Solo ADMIN. */
import { pedirJson } from "./cliente.js";

export const listarCuponesAdmin = ({ signal } = {}) => pedirJson("/admin/cupones", { signal, conToken: true });
export const crearCupon = (cuerpo) => pedirJson("/admin/cupones", { metodo: "POST", cuerpo, conToken: true });
export const cambiarCupon = (id, cuerpo) => pedirJson(`/admin/cupones/${id}`, { metodo: "PATCH", cuerpo, conToken: true });
export const eliminarCupon = (id) => pedirJson(`/admin/cupones/${id}`, { metodo: "DELETE", conToken: true });
