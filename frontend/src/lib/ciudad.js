/** Ciudad donde se entrega (Pamplona). Debe coincidir con la caja del servidor (backend/app/modules/envio/ciudad.py). */
export const NOMBRE_CIUDAD = "Pamplona";
export const CAJA = { latMin: 7.25, latMax: 7.5, lonMin: -72.8, lonMax: -72.5 };
export const CENTRO = [7.3756, -72.6479]; // plaza principal; el mapa arranca aquí si aún no hay un punto

export const dentroDeCiudad = (lat, lon) => lat >= CAJA.latMin && lat <= CAJA.latMax && lon >= CAJA.lonMin && lon <= CAJA.lonMax;

/** Distancia en línea recta (Haversine) en km. Solo se usa en la demostración sin servidor. */
export function distanciaKm([la1, lo1], [la2, lo2]) {
  const r = (g) => (g * Math.PI) / 180;
  const h = Math.sin(r(la2 - la1) / 2) ** 2 + Math.cos(r(la1)) * Math.cos(r(la2)) * Math.sin(r(lo2 - lo1) / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.sqrt(h));
}
