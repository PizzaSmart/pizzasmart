/** Envío del cliente (T4-29). Contratos: docs/contratos/api_sprint4_envio.md y api_sprint4_estimar.md. Rutas públicas. */
import { MODO_DEMO } from "./demo.js";
import { CENTRO, NOMBRE_CIUDAD, dentroDeCiudad, distanciaKm } from "../lib/ciudad.js";
import { ZONAS, coberturaMaxima, zonaPorKm } from "../lib/envio.js";
import { ErrorApi, pedirJson } from "./cliente.js";

/** Zonas activas con sus tarifas. En modo demostración (sin servidor) se usan las del mockup. */
export async function zonasPublicas({ signal } = {}) {
  if (MODO_DEMO) return ZONAS.map((z) => ({ id: z.id, nombre: z.nombre, km_min: z.minKm, km_max: z.maxKm, precio: z.precio }));
  return pedirJson("/envio/zonas", { signal });
}

/** Distancia, zona y costo a partir de la dirección, o de un punto marcado en el mapa (`latitud` y `longitud`).
 *  Errores: DIRECCION_NO_ENCONTRADA (422), FUERA_DE_CIUDAD (422, no es Pamplona), FUERA_DE_COBERTURA (422),
 *  503/red/tiempo agotado → la pantalla pide marcar el punto en el mapa. En la demostración (sin servidor) solo se
 *  calcula con el punto del mapa, midiendo desde el centro de Pamplona. */
export async function estimarEnvio(direccion, { ciudad, latitud, longitud, signal } = {}) {
  const conPunto = latitud != null && longitud != null;
  if (MODO_DEMO) {
    if (!conPunto) throw new ErrorApi("En la demostración no se busca la dirección. Márcala en el mapa.", { status: 503, codigo: "SERVICIO_NO_DISPONIBLE" });
    if (!dentroDeCiudad(latitud, longitud)) throw new ErrorApi(`Esa dirección no está en ${NOMBRE_CIUDAD}. Solo entregamos en ${NOMBRE_CIUDAD}.`, { status: 422, codigo: "FUERA_DE_CIUDAD" });
    const km = Math.round(distanciaKm(CENTRO, [latitud, longitud]) * 1.3 * 10) / 10;
    const zona = zonaPorKm(km);
    if (!zona) throw new ErrorApi(`Tu dirección está a ${km} km: fuera de nuestra zona de cobertura (máximo ${coberturaMaxima()} km).`, { status: 422, codigo: "FUERA_DE_COBERTURA", detalles: [{ campo: "direccion", mensaje: `maximo_km=${coberturaMaxima()}` }] });
    return { direccion_encontrada: direccion, distancia_km: String(km), zona: { id: zona.id, nombre: zona.nombre, precio: String(zona.precio) }, costo_envio: String(zona.precio), latitud, longitud, origen: "mapa" };
  }
  return pedirJson("/envio/estimar", { metodo: "POST", cuerpo: { direccion, ...(ciudad ? { ciudad } : {}), ...(conPunto ? { latitud, longitud } : {}) }, signal });
}
