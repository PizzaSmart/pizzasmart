/** Zonas de envío del administrador (T4-31). Contrato: docs/contratos/api_sprint4_envio.md. Solo ADMIN. */
import { pedirJson } from "./cliente.js";

export const listarZonasAdmin = ({ signal } = {}) => pedirJson("/admin/envio/zonas", { signal, conToken: true });
export const crearZona = (cuerpo) => pedirJson("/admin/envio/zonas", { metodo: "POST", cuerpo, conToken: true });
export const actualizarZona = (id, cuerpo) => pedirJson(`/admin/envio/zonas/${id}`, { metodo: "PUT", cuerpo, conToken: true });

/** Ubicación del local (T4-28/T4-31): desde ahí se miden las distancias. Solo ADMIN, solo Pamplona. */
export const verLocal = ({ signal } = {}) => pedirJson("/admin/envio/local", { signal, conToken: true });
export const guardarLocal = (cuerpo) => pedirJson("/admin/envio/local", { metodo: "PUT", cuerpo, conToken: true });
export const buscarDireccionLocal = (direccion, { signal } = {}) => pedirJson("/admin/envio/local/buscar", { metodo: "POST", cuerpo: { direccion }, conToken: true, signal });
