import { estadoProducto, formDesdeProducto, formVacio, payloadProducto, validarProducto } from "./productoAdmin.js";

const llenar = (parche = {}) => {
  const f = formVacio([{ id: 2 }]);
  f.nombre = "Hawaiana";
  f.variantes[0].precio = "28000"; f.variantes[1].precio = "38000"; f.variantes[2].precio = "54000";
  return { ...f, ...parche };
};

test("un formulario completo es válido", () => expect(validarProducto(llenar()).valido).toBe(true));

test("nombre obligatorio y de máximo 100 caracteres", () => {
  expect(validarProducto(llenar({ nombre: "  " })).errores.nombre).toMatch(/nombre/i);
  expect(validarProducto(llenar({ nombre: "x".repeat(101) })).errores.nombre).toMatch(/100/);
});

test("categoría obligatoria", () => expect(validarProducto(llenar({ categoria_id: "" })).errores.categoria).toBeTruthy());

test.each([["", /precio/i], ["abc", /número/i], ["0", /mayor que cero/], ["-5000", /mayor que cero/], ["35000.5", /enteros/], ["99999999", /alto/]])(
  "precio %j se rechaza", (valor, mensaje) => {
    const f = llenar(); f.variantes[1].precio = valor;
    const r = validarProducto(f);
    expect(r.valido).toBe(false);
    expect(r.errores.variantes[1]).toMatch(mensaje);
  });

test("tamaño repetido y tamaño vacío", () => {
  const f = llenar(); f.variantes[2].nombre = " mediana ";
  expect(validarProducto(f).errores.variantes[2]).toMatch(/otra variante/);
  f.variantes[2].nombre = "";
  expect(validarProducto(f).errores.variantes[2]).toMatch(/tamaño/);
});

test("debe quedar al menos una variante activa", () => {
  const f = llenar(); f.variantes.forEach((v) => { v.activa = false; });
  expect(validarProducto(f).errores.general).toMatch(/al menos una variante/);
});

test("el payload usa la Mediana como precio base y precios adicionales relativos", () => {
  const p = payloadProducto(llenar({ ingredientes: "queso, jamón, queso", descripcion: " " }));
  expect(p.precio_base).toBe(38000);
  expect(p.variantes.map((v) => v.precio_adicional)).toEqual([-10000, 0, 16000]);
  expect(p.ingredientes).toEqual([{ nombre: "queso" }, { nombre: "jamón" }]);
  expect(p.descripcion).toBeNull();
  expect(p.variantes[1].diametro_cm).toBe(33);
});

test("editar: formDesdeProducto devuelve el precio final y conserva los ids", () => {
  const f = formDesdeProducto({ id: 1, nombre: "A", categoria_id: 2, precio_base: 30000, ingredientes: [{ nombre: "queso" }],
    variantes: [{ id: 11, nombre: "Mediana", precio_adicional: 0, precio_total: 30000, diametro_cm: 33, activo: true }] });
  expect(f.variantes[0]).toMatchObject({ id: 11, precio: "30000", detalle: "33 cm", activa: true });
  expect(f.ingredientes).toBe("queso");
  expect(payloadProducto(f).variantes[0].id).toBe(11);
});

test("estado visible", () => {
  expect(estadoProducto({ activo: false })).toBe("Inactivo");
  expect(estadoProducto({ activo: true, disponible: false })).toBe("No disponible");
  expect(estadoProducto({ activo: true, disponible: true })).toBe("Activo");
});
