import { ZONAS, coberturaMaxima, costoEnvio, datosFueraDeCobertura, etiquetaZona, kmRepresentativo, normalizarZonas, zonaPorKm } from "./envio.js";

const API = [
  { id: 2, nombre: "B", km_min: "3.00", km_max: "6.00", precio: "7500.00" },
  { id: 1, nombre: "A", km_min: "0.00", km_max: "3.00", precio: "5000.00" },
];

test("normaliza la forma de la API y ordena por distancia", () => {
  const z = normalizarZonas(API);
  expect(z.map((x) => x.nombre)).toEqual(["A", "B"]);
  expect(z[1]).toMatchObject({ minKm: 3, maxKm: 6, precio: 7500 });
});

test("cada zona cubre minKm < km ≤ maxKm", () => {
  const z = normalizarZonas(API);
  expect(zonaPorKm(3, z).nombre).toBe("A");
  expect(zonaPorKm(3.1, z).nombre).toBe("B");
  expect(zonaPorKm(6.1, z)).toBeNull();
});

test("costo: recoger es 0 y fuera de zonas es 0; con zonas de la API usa su tarifa", () => {
  const z = normalizarZonas(API);
  expect(costoEnvio("Recoger", 2, z)).toBe(0);
  expect(costoEnvio("Domicilio", 4, z)).toBe(7500);
  expect(costoEnvio("Domicilio", 2)).toBe(ZONAS[0].precio);
});

test("km representativo cae dentro del tramo y la etiqueta lo describe", () => {
  const z = normalizarZonas(API)[1];
  const km = kmRepresentativo(z);
  expect(km > 3 && km <= 6).toBe(true);
  expect(etiquetaZona(z)).toContain("hasta 6 km");
  expect(coberturaMaxima(normalizarZonas(API))).toBe(6);
});

test("lee km y cobertura del error del servidor", () => {
  const e = { message: "Tu dirección está a 17.3 km (máximo 15 km).", detalles: [{ mensaje: "maximo_km=15" }] };
  expect(datosFueraDeCobertura(e)).toEqual({ km: 17.3, maximo: 15 });
  expect(datosFueraDeCobertura({ message: "x" }, normalizarZonas(API))).toEqual({ km: null, maximo: 6 });
});
