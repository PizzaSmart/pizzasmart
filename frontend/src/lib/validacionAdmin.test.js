import { describe, expect, it } from "vitest";
import {
  aNumero, cuerpoCategoria, cuerpoCupon, cuerpoUsuario, cuerpoZona, errorParaCampos, erroresDelServidor, etiquetaActivo, etiquetaEntrega,
  etiquetaRol, motivoNoEliminarCategoria, motivoNoEliminarCupon, seCruzan, validarCategoria, validarCupon, validarUsuario, validarZona,
} from "./validacionAdmin.js";

const ZONAS = [
  { id: 1, nombre: "Zona cercana", km_min: "0.0", km_max: "3.0", activo: true },
  { id: 2, nombre: "Zona intermedia", km_min: "3.0", km_max: "6.0", activo: true },
  { id: 3, nombre: "Vieja", km_min: "1.0", km_max: "2.0", activo: false },
];
const zona = (c = {}) => ({ nombre: "Lejana", km_min: "6", km_max: "10", precio: "11000", activo: true, ...c });

describe("aNumero", () => {
  it.each([["5", 5], ["5,5", 5.5], ["5.5", 5.5], ["5.000", 5000], ["1.234.567", 1234567], ["-1", -1], [" 7 ", 7]])("%s → %s", (t, n) => expect(aNumero(t)).toBe(n));
  it.each(["", "abc", "1e3", null, undefined, "5,5,5"])("%s → NaN", (t) => expect(aNumero(t)).toBeNaN());
});

describe("zonas", () => {
  it("acepta una zona contigua", () => expect(validarZona(zona(), ZONAS).valido).toBe(true));
  it("km negativos y tarifa negativa", () => {
    const { errores } = validarZona(zona({ km_min: "-1", precio: "-5" }), ZONAS);
    expect(errores.km_min).toMatch(/negativos/);
    expect(errores.precio).toBe("La tarifa no puede ser negativa.");
  });
  it("km_max debe ser mayor que km_min", () => expect(validarZona(zona({ km_min: "10", km_max: "10" }), ZONAS).errores.km_max).toMatch(/mayor que los km de inicio \(10\)/));
  it("nombre vacío, largo y repetido", () => {
    expect(validarZona(zona({ nombre: " " }), ZONAS).errores.nombre).toMatch(/Escribe/);
    expect(validarZona(zona({ nombre: "x".repeat(61) }), ZONAS).errores.nombre).toMatch(/60/);
    expect(validarZona(zona({ nombre: "zona CERCANA" }), ZONAS).errores.nombre).toMatch(/Ya existe/);
  });
  it("se cruza con una zona activa y nombra cuál", () => {
    const { errores, valido } = validarZona(zona({ km_min: "5", km_max: "8" }), ZONAS);
    expect(valido).toBe(false);
    expect(errores.km_min).toContain("«Zona intermedia» (3–6 km)");
  });
  it("una zona inactiva no cuenta y una zona inactiva puede cruzarse", () => {
    expect(validarZona(zona({ km_min: "1", km_max: "2" }), ZONAS.slice(0, 0).concat(ZONAS[2])).valido).toBe(true);
    expect(validarZona(zona({ km_min: "5", km_max: "8", activo: false }), ZONAS).valido).toBe(true);
  });
  it("al editar no se cruza consigo misma", () => expect(validarZona(zona({ nombre: "Zona cercana", km_min: "0", km_max: "3" }), ZONAS, 1).valido).toBe(true));
  it("tarifa con comas y puntos y centavos de más", () => {
    expect(validarZona(zona({ precio: "11.000" }), ZONAS).valido).toBe(true);
    expect(validarZona(zona({ precio: "10,555" }), ZONAS).errores.precio).toMatch(/2 decimales/);
    expect(validarZona(zona({ precio: "" }), ZONAS).errores.precio).toMatch(/pesos/);
  });
  it("seCruzan: contiguas no, solapadas sí", () => {
    expect(seCruzan({ km_min: 0, km_max: 3 }, { km_min: 3, km_max: 6 })).toBe(false);
    expect(seCruzan({ km_min: 0, km_max: 3 }, { km_min: 2, km_max: 5 })).toBe(true);
  });
  it("cuerpoZona convierte a números", () => expect(cuerpoZona(zona({ precio: "11.000", km_max: "10,5" }))).toEqual({ nombre: "Lejana", km_min: 6, km_max: 10.5, precio: 11000, activo: true }));
});

describe("categorías", () => {
  const otras = [{ id: 1, nombre: "Clásicas" }];
  it("nombre obligatorio, único y orden 0–999", () => {
    expect(validarCategoria({ nombre: "" }, otras).errores.nombre).toMatch(/Escribe/);
    expect(validarCategoria({ nombre: "clásicas" }, otras).errores.nombre).toMatch(/Ya existe/);
    expect(validarCategoria({ nombre: "clásicas" }, otras, 1).valido).toBe(true);
    expect(validarCategoria({ nombre: "Postres", orden: "1000" }, otras).errores.orden).toMatch(/0 a 999/);
    expect(validarCategoria({ nombre: "Postres", orden: "2,5" }, otras).errores.orden).toBeTruthy();
    expect(validarCategoria({ nombre: "Postres", orden: "" }, otras).valido).toBe(true);
  });
  it("cuerpo", () => expect(cuerpoCategoria({ nombre: " Bebidas ", descripcion: " ", orden: "" })).toEqual({ nombre: "Bebidas", descripcion: null, orden: 0, activo: true }));
  it("motivo de eliminar", () => {
    expect(motivoNoEliminarCategoria({ total_productos: 0 })).toBeNull();
    expect(motivoNoEliminarCategoria({ total_productos: 1 })).toMatch(/tiene 1 producto\./);
    expect(motivoNoEliminarCategoria({ total_productos: 3 })).toMatch(/tiene 3 productos\./);
  });
});

describe("cupones", () => {
  it("código y porcentaje", () => {
    expect(validarCupon({ codigo: "", porcentaje: "10" }).errores.codigo).toMatch(/Escribe/);
    expect(validarCupon({ codigo: "ab", porcentaje: "10" }).errores.codigo).toMatch(/3 a 30/);
    expect(validarCupon({ codigo: "con espacio", porcentaje: "10" }).errores.codigo).toMatch(/3 a 30/);
    expect(validarCupon({ codigo: "pizza10", porcentaje: "10" }, [{ codigo: "PIZZA10" }]).errores.codigo).toMatch(/Ya existe/);
    for (const mal of ["0", "101", "5,5", "", "abc"]) expect(validarCupon({ codigo: "OK1", porcentaje: mal }).errores.porcentaje).toMatch(/1 % a 100 %/);
    expect(validarCupon({ codigo: "ok1", porcentaje: "100" }).valido).toBe(true);
  });
  it("cuerpo en mayúsculas", () => expect(cuerpoCupon({ codigo: " verano25 ", porcentaje: "25" })).toEqual({ codigo: "VERANO25", porcentaje: 25, activo: true }));
  it("motivo de eliminar", () => {
    expect(motivoNoEliminarCupon({ veces_usado: 0 })).toBeNull();
    expect(motivoNoEliminarCupon({ veces_usado: 4 })).toBe("Usado en 4 pedidos: no se puede eliminar, desactívalo.");
  });
});

describe("usuarios", () => {
  const ok = { nombre: "Nora", email: "nora@pizzasmart.co", password: "Temporal123", rol: "EMPLEADO" };
  it("válido", () => expect(validarUsuario(ok).valido).toBe(true));
  it("campos inválidos", () => {
    expect(validarUsuario({ ...ok, nombre: "" }).errores.nombre).toBeTruthy();
    for (const mal of ["sin-arroba", "a@b", "a b@c.co", ""]) expect(validarUsuario({ ...ok, email: mal }).errores.email).toMatch(/correo válido/);
    expect(validarUsuario({ ...ok, password: "corta" }).errores.password).toBe("Usa al menos 8 caracteres.");
    expect(validarUsuario({ ...ok, rol: "CLIENTE" }).errores.rol).toBe("Elige un rol.");
    expect(validarUsuario(ok, [{ email: "NORA@pizzasmart.co" }]).errores.email).toMatch(/Ya existe/);
  });
  it("cuerpo normaliza el correo", () => expect(cuerpoUsuario({ ...ok, email: " Nora@Pizzasmart.CO " }).email).toBe("nora@pizzasmart.co"));
});

describe("textos y errores del servidor", () => {
  it("nombres legibles", () => {
    expect(etiquetaRol("ADMIN")).toBe("Administrador"); expect(etiquetaRol("EMPLEADO")).toBe("Empleado"); expect(etiquetaRol("CLIENTE")).toBe("Cliente");
    expect(etiquetaActivo(true)).toBe("Activo"); expect(etiquetaActivo(false)).toBe("Inactivo");
    expect(etiquetaEntrega("RECOGER")).toBe("Recoger en el local"); expect(etiquetaEntrega("DOMICILIO")).toBe("Domicilio");
  });
  it("erroresDelServidor quita body. y deja el primero de cada campo", () => {
    expect(erroresDelServidor([{ campo: "body.nombre", mensaje: "a" }, { campo: "nombre", mensaje: "b" }, { campo: "km_min", mensaje: "c" }])).toEqual({ nombre: "a", km_min: "c" });
  });
  it("errorParaCampos: 409 va al campo, 422 por campos, otros al aviso general", () => {
    expect(errorParaCampos({ esConflicto: true, message: "Ya existe" }, "nombre")).toEqual({ campos: { nombre: "Ya existe" }, general: null });
    expect(errorParaCampos({ esValidacion: true, detalles: [{ campo: "body.codigo", mensaje: "mal" }], message: "x" }).campos).toEqual({ codigo: "mal" });
    expect(errorParaCampos({ esValidacion: true, detalles: [], message: "x" })).toEqual({ campos: {}, general: "x" });
    expect(errorParaCampos({ message: "caído" })).toEqual({ campos: {}, general: "caído" });
    expect(errorParaCampos(null)).toEqual({ campos: {}, general: null });
  });
});
