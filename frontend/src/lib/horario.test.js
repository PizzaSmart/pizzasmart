import { describe, expect, it } from "vitest";
import { estaAbierto, textoInsignia } from "./horario.js";

const aUtc = (h, m = 0) => new Date(Date.UTC(2026, 11, 14, h, m)); // Colombia = UTC-5
describe("horario del local", () => {
  it("abre a las 12:00 y cierra a las 23:00 hora de Colombia", () => {
    expect(estaAbierto(aUtc(16, 59))).toBe(false); // 11:59
    expect(estaAbierto(aUtc(17, 0))).toBe(true);   // 12:00
    expect(estaAbierto(aUtc(3, 59))).toBe(true);   // 22:59
    expect(estaAbierto(aUtc(4, 0))).toBe(false);   // 23:00
  });
  it("la insignia dice la verdad", () => {
    expect(textoInsignia(aUtc(20))).toBe("Abierto ahora · hasta las 23:00");
    expect(textoInsignia(aUtc(10))).toBe("Cerrado ahora · abrimos a las 12:00");
  });
});
