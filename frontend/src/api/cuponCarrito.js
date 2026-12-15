/** Cupón del carrito (T4-42). Contrato: docs/contratos/api_sprint4_cupones.md. */
import { pedirJson } from "./cliente.js";

/** El carrito pregunta si un código sirve (T4-42). Solo CLIENTE. Responde {codigo, porcentaje}; 404 si no existe o está apagado. */
export const validarCupon = (codigo, { signal } = {}) =>
  pedirJson(`/cupones/${encodeURIComponent(String(codigo).trim().toUpperCase())}`, { signal, conToken: true });
