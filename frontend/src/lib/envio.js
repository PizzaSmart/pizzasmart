/** Zonas de domicilio del mockup V6 (costo por distancia estimada desde el local). */
export const ZONAS = [
  { id: "near", nombre: "Zona cercana", minKm: 0, maxKm: 3, precio: 5000 },
  { id: "mid", nombre: "Zona intermedia", minKm: 3, maxKm: 6, precio: 7500 },
  { id: "far", nombre: "Zona extendida", minKm: 6, maxKm: 10, precio: 11000 },
  { id: "outer", nombre: "Perímetro exterior", minKm: 10, maxKm: 15, precio: 15000 },
];
/** Opciones del selector: km representativo de cada tramo. */
export const OPCIONES_DISTANCIA = [
  { km: 2, etiqueta: "Hasta 3 km" },
  { km: 5, etiqueta: "De 3 a 6 km" },
  { km: 8, etiqueta: "De 6 a 10 km" },
  { km: 12, etiqueta: "De 10 a 15 km" },
];
export const zonaPorKm = (km) => ZONAS.find((z) => km > z.minKm && km <= z.maxKm) ?? ZONAS[ZONAS.length - 1];
export const costoEnvio = (tipo, km) => (tipo === "Recoger" ? 0 : zonaPorKm(km).precio);
