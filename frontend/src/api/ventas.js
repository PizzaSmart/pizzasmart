/** Pizzas más vendidas (T4-08, HU-10; backend T3-14). Ruta pública del módulo de recomendaciones.
 *  GET /recomendaciones/mas-vendidas?limite=1..10 → { tipo: "MAS_VENDIDAS" | "DESTACADAS", mensaje, aviso, items: [...] }
 *  DESTACADAS = todavía no hay pedidos ENTREGADO: son destacados de la casa, no un ranking de popularidad. */
import { pedirJson } from "./cliente.js";

export const RUTA_MAS_VENDIDAS = "/recomendaciones/mas-vendidas";
export const masVendidas = ({ limite = 5, signal } = {}) => pedirJson(`${RUTA_MAS_VENDIDAS}?limite=${limite}`, { signal });
