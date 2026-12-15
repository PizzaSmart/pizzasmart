import { describe, expect, it, vi } from "vitest";
import { filaDesdeZona, filaNueva, filasCambiadas, guardarFilas, validarFilas } from "./zonasAdmin.js";

const z = (id, nombre, a, b, precio, activo = true) => filaDesdeZona({ id, nombre, km_min: `${a}.0`, km_max: `${b}.0`, precio: `${precio}.00`, activo, tiene_pedidos: false });

describe("zonasAdmin", () => {
  it("detecta solo lo que cambió y lo nuevo", () => {
    const orig = [z(1, "A", 0, 3, 5000), z(2, "B", 3, 6, 7500)];
    const filas = [{ ...orig[0], precio: "6000" }, orig[1], filaNueva(6)];
    expect(filasCambiadas(filas, orig).map((f) => f.clave)).toEqual(["z1", filas[2].clave]);
    expect(filasCambiadas(orig, orig)).toEqual([]);
  });
  it("valida las filas entre sí (cruce entre dos filas editadas)", () => {
    const filas = [{ ...z(1, "A", 0, 3, 5000), km_max: "4" }, z(2, "B", 3, 6, 7500)];
    const e = validarFilas(filas);
    expect(e.z1.km_min).toMatch(/Se cruza con «B»/);
    expect(e.z2.km_min).toMatch(/Se cruza con «A»/);
  });
  it("sin errores en zonas contiguas", () => expect(validarFilas([z(1, "A", 0, 3, 5000), z(2, "B", 3, 6, 7500)])).toEqual({}));
  it("una zona nueva vacía tiene errores en nombre, km hasta y tarifa", () => {
    const nueva = filaNueva(0);
    expect(Object.keys(validarFilas([nueva])[nueva.clave]).sort()).toEqual(["km_max", "nombre", "precio"]);
  });

  it("reintenta lo que falló de forma pasajera (intercambio de rangos)", async () => {
    // A pasa de 0–3 a 3–6 y B de 3–6 a 0–3: el servidor rechaza el primero hasta que se guarde el segundo.
    const guardadasEnServidor = [];
    const actualizar = vi.fn(async (id, cuerpo) => {
      const choca = id === 1 && !guardadasEnServidor.includes(2);
      if (choca) throw Object.assign(new Error("se cruza"), { esValidacion: true });
      guardadasEnServidor.push(id);
    });
    const filas = [z(1, "A", 3, 6, 5000), z(2, "B", 0, 3, 7500)];
    const r = await guardarFilas(filas, { crear: vi.fn(), actualizar });
    expect(r.guardadas.sort()).toEqual(["z1", "z2"]);
    expect(r.fallos).toEqual({});
  });
  it("si no hay progreso devuelve los errores definitivos", async () => {
    const actualizar = vi.fn(async () => { throw new Error("no"); });
    const r = await guardarFilas([z(1, "A", 0, 3, 5000)], { crear: vi.fn(), actualizar });
    expect(r.guardadas).toEqual([]);
    expect(Object.keys(r.fallos)).toEqual(["z1"]);
  });
  it("crea las nuevas con crear()", async () => {
    const crear = vi.fn(async () => ({}));
    const nueva = { ...filaNueva(6), nombre: "N", km_max: "9", precio: "9000" };
    const r = await guardarFilas([nueva], { crear, actualizar: vi.fn() });
    expect(crear).toHaveBeenCalledWith({ nombre: "N", km_min: 6, km_max: 9, precio: 9000, activo: true });
    expect(r.guardadas).toEqual([nueva.clave]);
  });
});
