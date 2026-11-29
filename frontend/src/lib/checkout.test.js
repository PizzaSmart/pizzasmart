import { armarPedido, normalizarPedido, validarCheckout } from "./checkout.js";
import { costoEnvio, zonaPorKm } from "./envio.js";

const form = { nombre: "Camila Rojas", telefono: "300 555 0198", direccion: "Calle 106 # 18A-32", tipo: "Domicilio", metodo: "Efectivo",
  numeroTarjeta: "4242 4242 4242 4242", vencimiento: "12 / 28", cvv: "123", banco: "", celularPago: "" };

test("el nombre del pedido es obligatorio", () => {
  expect(validarCheckout({ ...form, nombre: " " })[0]).toMatch(/nombre/i);
  expect(validarCheckout(form)).toEqual([]);
});
test("domicilio exige dirección; recoger no", () => {
  expect(validarCheckout({ ...form, direccion: "" })).toHaveLength(1);
  expect(validarCheckout({ ...form, direccion: "", tipo: "Recoger" })).toEqual([]);
});
test("valida el método de pago elegido", () => {
  expect(validarCheckout({ ...form, metodo: "Tarjeta", numeroTarjeta: "12" })[0]).toMatch(/tarjeta/i);
  expect(validarCheckout({ ...form, metodo: "PSE" })[0]).toMatch(/banco/i);
  expect(validarCheckout({ ...form, metodo: "Nequi" })[0]).toMatch(/Nequi/);
});
test("el cuerpo de POST /pedidos no incluye datos de tarjeta", () => {
  const items = [{ productoId: 1, varianteId: 2, cantidad: 2, precio: 38900 }];
  const cuerpo = armarPedido({ items, form: { ...form, metodo: "Tarjeta" }, costoEnvio: 5000, total: 82800, km: 2 });
  expect(cuerpo).toMatchObject({ nombre_cliente: "Camila Rojas", telefono_cliente: "3005550198", metodo_pago: "Tarjeta", total_esperado: 82800,
    items: [{ producto_id: 1, variante_id: 2, cantidad: 2, precio_unitario: 38900 }] });
  expect(JSON.stringify(cuerpo)).not.toMatch(/4242|cvv/i);
});
test("el cupón aplicado viaja en el pedido; sin cupón no se envía el campo", () => {
  const items = [{ productoId: 1, varianteId: 2, cantidad: 1, precio: 38900 }];
  expect(armarPedido({ items, form, costoEnvio: 5000, total: 39010, km: 2, cupon: "PIZZA10" })).toMatchObject({ cupon: "PIZZA10" });
  expect(armarPedido({ items, form, costoEnvio: 5000, total: 43900, km: 2 })).not.toHaveProperty("cupon");
});
test("domicilio envía distancia_km y tipo_entrega; recoger no envía distancia", () => {
  const items = [{ productoId: 1, varianteId: 2, cantidad: 1, precio: 38900 }];
  const dom = armarPedido({ items, form, costoEnvio: 7500, total: 46400, km: 5 });
  expect(dom).toMatchObject({ tipo_entrega: "DOMICILIO", distancia_km: 5, costo_envio: 7500 });
  const rec = armarPedido({ items, form: { ...form, tipo: "Recoger", direccion: "" }, costoEnvio: 0, total: 38900, km: 5 });
  expect(rec).toMatchObject({ tipo_entrega: "RECOGER", costo_envio: 0, direccion_envio: "Recoger en local" });
  expect(rec).not.toHaveProperty("distancia_km");
});
test("normalizarPedido completa nombres desde el carrito", () => {
  const items = [{ productoId: 1, varianteId: 2, nombre: "Pamplona", tamano: "Mediana", cantidad: 1, precio: 38900 }];
  const p = normalizarPedido({ id: 7, estado: "PENDIENTE", total: 43900, items: [{ producto_id: 1, variante_id: 2, cantidad: 1, precio_unitario_historico: 38900 }] }, items, { costoEnvio: 5000, form });
  expect(p.items[0]).toMatchObject({ nombre: "Pamplona", variante: "Mediana", precio_unitario_historico: 38900 });
  expect(p.total).toBe(43900);
});
test("zonas de envío del mockup", () => {
  expect(zonaPorKm(2).precio).toBe(5000);
  expect(zonaPorKm(12).nombre).toBe("Perímetro exterior");
  expect(costoEnvio("Recoger", 12)).toBe(0);
});
