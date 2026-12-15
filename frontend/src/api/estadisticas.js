/** Estadísticas del administrador (T4-39). GET /admin/estadisticas/productos-mas-vendidos (backend T4-10). Solo ADMIN.
 *  Respuesta: { criterio, limite, desde, hasta, resumen: { ventas_entregadas, pedidos_totales, pedidos_entregados,
 *  ticket_promedio, unidades_entregadas }, productos: [{ posicion, producto_id, nombre, categoria, unidades, pedidos, ingresos }] } */
import { pedirJson } from "./cliente.js";

export const estadisticasProductos = ({ limite = 5, signal } = {}) => pedirJson(`/admin/estadisticas/productos-mas-vendidos?limite=${limite}`, { signal, conToken: true });
