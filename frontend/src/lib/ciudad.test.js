import { CENTRO, dentroDeCiudad, distanciaKm } from "./ciudad.js";

test("Pamplona está dentro y Bogotá, Cúcuta y Bucaramanga no", () => {
  expect(dentroDeCiudad(...CENTRO)).toBe(true);
  expect(dentroDeCiudad(4.711, -74.072)).toBe(false);
  expect(dentroDeCiudad(7.8939, -72.5078)).toBe(false);
  expect(dentroDeCiudad(7.1254, -73.1198)).toBe(false);
});

test("distancia en línea recta", () => {
  expect(distanciaKm(CENTRO, CENTRO)).toBe(0);
  expect(distanciaKm([7.3756, -72.6479], [7.3856, -72.6479])).toBeCloseTo(1.11, 1);
});
