/** Categorías del administrador (T4-33). Contrato: docs/contratos/api_sprint4_categorias.md. Solo ADMIN. */
import { pedirJson } from "./cliente.js";

export const listarCategoriasAdmin = ({ signal } = {}) => pedirJson("/admin/categorias", { signal, conToken: true });
export const crearCategoria = (cuerpo) => pedirJson("/admin/categorias", { metodo: "POST", cuerpo, conToken: true });
export const actualizarCategoria = (id, cuerpo) => pedirJson(`/admin/categorias/${id}`, { metodo: "PUT", cuerpo, conToken: true });
export const eliminarCategoria = (id) => pedirJson(`/admin/categorias/${id}`, { metodo: "DELETE", conToken: true });
