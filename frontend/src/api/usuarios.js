/** Usuarios y roles del administrador (T4-37). Contrato: docs/contratos/api_sprint4_usuarios.md. Solo ADMIN. */
import { pedirJson } from "./cliente.js";

export const listarUsuarios = ({ signal } = {}) => pedirJson("/admin/usuarios", { signal, conToken: true });
export const crearUsuario = (cuerpo) => pedirJson("/admin/usuarios", { metodo: "POST", cuerpo, conToken: true });
export const cambiarUsuario = (id, cuerpo) => pedirJson(`/admin/usuarios/${id}`, { metodo: "PATCH", cuerpo, conToken: true });
