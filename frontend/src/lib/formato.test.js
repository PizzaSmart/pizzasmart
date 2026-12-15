import { aFecha, centimetros, fechaHoraColombia, limpiarTelefono, precio, variantePorDefecto } from "./formato.js";

test("formatea pesos colombianos", () => {
  expect(precio(38900)).toBe("$ 38.900");
  expect(precio("32900.00")).toBe("$ 32.900");
});

test("centímetros por tamaño", () => {
  expect(centimetros("Mediana")).toBe(33);
  expect(centimetros("Pequeña")).toBe(25);
  expect(centimetros("XL")).toBeNull();
});

test("Mediana es el tamaño por defecto", () => {
  const v = [{ id: 1, nombre: "Pequeña" }, { id: 2, nombre: "Mediana" }, { id: 3, nombre: "Grande" }];
  expect(variantePorDefecto(v).id).toBe(2);
  expect(variantePorDefecto([{ id: 9, nombre: "Única" }]).id).toBe(9);
  expect(variantePorDefecto([])).toBeNull();
});

describe("fechas del servidor (hora UTC sin «Z» → hora de Colombia)", () => {
  test("una fecha sin zona se lee como UTC", () => {
    expect(aFecha("2026-12-15T17:08:00").toISOString()).toBe("2026-12-15T17:08:00.000Z");
    expect(aFecha("2026-12-15 17:08:00").toISOString()).toBe("2026-12-15T17:08:00.000Z");
    expect(aFecha("2026-12-15T17:08:00.123456").toISOString()).toBe("2026-12-15T17:08:00.123Z");
  });
  test("si ya trae zona no se cambia", () => {
    expect(aFecha("2026-12-15T17:08:00Z").toISOString()).toBe("2026-12-15T17:08:00.000Z");
    expect(aFecha("2026-12-15T12:08:00-05:00").toISOString()).toBe("2026-12-15T17:08:00.000Z");
  });
  test("un pedido hecho a las 12:08 p. m. en Colombia se muestra a las 12:08, no a las 5:08", () => {
    const texto = fechaHoraColombia("2026-12-15T17:08:00");
    expect(texto).toMatch(/12:08/);
    expect(texto).not.toMatch(/05:08|5:08/);
    expect(texto).toMatch(/p\.\s?m\./);
  });
});

describe("teléfonos: solo números", () => {
  test("quita las letras y avisa", () => {
    expect(limpiarTelefono("julian")).toEqual({ valor: "", quitoLetras: true });
    expect(limpiarTelefono("300 555 0198")).toEqual({ valor: "300 555 0198", quitoLetras: false });
    expect(limpiarTelefono("+57 300a5550198")).toEqual({ valor: "+57 3005550198", quitoLetras: true });
  });
});
