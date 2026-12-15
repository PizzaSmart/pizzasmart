/** Zonas y costo de envío (T4-29). Las zonas VIGENTES vienen de la API (`GET /envio/zonas`); las de abajo solo se usan
 *  en el modo demostración (sin servidor) y como valor por defecto de las funciones. */
import { precio } from "./formato.js";

/** Zonas del mockup V6, solo para el modo demostración. */
export const ZONAS = [
  { id: "near", nombre: "Zona cercana", minKm: 0, maxKm: 3, precio: 5000 },
  { id: "mid", nombre: "Zona intermedia", minKm: 3, maxKm: 6, precio: 7500 },
  { id: "far", nombre: "Zona extendida", minKm: 6, maxKm: 10, precio: 11000 },
  { id: "outer", nombre: "Perímetro exterior", minKm: 10, maxKm: 15, precio: 15000 },
];

/** De la forma de la API ({km_min, km_max, precio} como texto) a la que usa la pantalla, ordenada por km. */
export const normalizarZonas = (zonas = []) =>
  zonas.map((z) => ({ id: z.id, nombre: z.nombre, minKm: Number(z.km_min), maxKm: Number(z.km_max), precio: Number(z.precio) })).sort((a, b) => a.minKm - b.minKm);

/** Cada zona cubre minKm < km ≤ maxKm (igual que el servidor). `null` si ninguna la cubre. */
export const zonaPorKm = (km, zonas = ZONAS) => zonas.find((z) => km > z.minKm && km <= z.maxKm) ?? null;
export const costoEnvio = (tipo, km, zonas = ZONAS) => (tipo === "Recoger" ? 0 : zonaPorKm(km, zonas)?.precio ?? 0);

export const coberturaMaxima = (zonas) => zonas.reduce((m, z) => Math.max(m, z.maxKm), 0);
const km = (n) => String(Number(n)).replace(".", ",");
export const textoKm = km;
/** «Zona cercana · hasta 3 km · $ 5.000» (texto de la lista manual). */
export const etiquetaZona = (z) => `${z.nombre} · hasta ${km(z.maxKm)} km · ${precio(z.precio)}`;
/** Distancia que se manda al servidor cuando la persona elige su zona a mano: un punto dentro del tramo (minKm, maxKm]. */
export const kmRepresentativo = (z) => Math.round((z.minKm + (z.maxKm - z.minKm) / 2) * 10) / 10;

/** Textos de cada estado del flujo (docs/diseno/FLUJO_DIRECCION_DISTANCIA_T4-27.md). */
export const TEXTOS = {
  ayuda: "Escribe calle, número y barrio de Pamplona. Calculamos tu envío al terminar.",
  calculando: "Calculando tu envío…",
  noEncontrada: { titulo: "No encontramos esa dirección", detalle: "Revisa la calle, el número o el barrio, o marca tu casa en el mapa." },
  noDisponible: { titulo: "No pudimos buscar la dirección ahora", detalle: "Marca tu casa en el mapa y seguimos." },
  otraCiudad: { titulo: "Solo entregamos en Pamplona", detalle: "Esa dirección no está en Pamplona. Revísala o marca tu casa en el mapa." },
  mapa: "Toca el mapa o arrastra el pin hasta tu casa.",
  fuera: (kmCalculados, maximo) => ({
    titulo: "Tu dirección queda fuera de nuestra cobertura",
    detalle: kmCalculados ? `Estás a ${km(kmCalculados)} km y llegamos hasta ${km(maximo)} km.` : `Llegamos hasta ${km(maximo)} km.`,
  }),
};

/** Lee km y cobertura de un error FUERA_DE_COBERTURA del servidor («…a 17.3 km… (máximo 15 km)»). */
export function datosFueraDeCobertura(error, zonas = []) {
  const m = String(error?.message ?? "").match(/a ([\d.,]+) km/);
  const mx = (error?.detalles ?? []).map((d) => String(d.mensaje ?? "").match(/maximo_km=([\d.]+)/)).find(Boolean);
  return { km: m ? Number(m[1].replace(",", ".")) : null, maximo: mx ? Number(mx[1]) : coberturaMaxima(zonas) };
}
