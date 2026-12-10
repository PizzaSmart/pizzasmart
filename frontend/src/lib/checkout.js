/** Validación del formulario de pago y armado del cuerpo de POST /pedidos (T2-06). */
export const soloDigitos = (s) => String(s ?? "").replace(/\D/g, "");

export function validarCheckout(f) {
  const errores = [];
  if (f.nombre.trim().length < 3) errores.push("Escribe el nombre de quien recibe el pedido.");
  if (soloDigitos(f.telefono).length < 7) errores.push("Escribe un teléfono de contacto válido.");
  if (f.tipo === "Domicilio" && f.direccion.trim().length < 5) errores.push("Escribe la dirección de entrega.");
  if (f.metodo === "Tarjeta") {
    if (soloDigitos(f.numeroTarjeta).length < 13) errores.push("Revisa el número de tarjeta.");
    if (!/^\d{2}\s*\/\s*\d{2}$/.test(f.vencimiento.trim())) errores.push("El vencimiento debe tener el formato MM / AA.");
    if (soloDigitos(f.cvv).length < 3) errores.push("Revisa el CVV.");
  }
  if (f.metodo === "PSE" && !f.banco) errores.push("Selecciona tu banco para pagar por PSE.");
  if ((f.metodo === "Nequi" || f.metodo === "Daviplata") && soloDigitos(f.celularPago).length < 10) errores.push(`Escribe el celular de tu cuenta ${f.metodo}.`);
  return errores;
}

/** Los datos de la tarjeta NO viajan al backend: la pasarela es de demostración y solo se envía el método. */
export function armarPedido({ items, form, costoEnvio, total, km, cupon = null }) {
  const recoger = form.tipo === "Recoger";
  return {
    nombre_cliente: form.nombre.trim(),
    telefono_cliente: soloDigitos(form.telefono),
    direccion_envio: recoger ? "Recoger en local" : form.direccion.trim(),
    tipo_entrega: recoger ? "RECOGER" : "DOMICILIO",
    // El servidor calcula la zona con distancia_km; costo_envio es solo lo que vio el cliente (debe ser una tarifa real).
    ...(recoger ? {} : { distancia_km: km }),
    ...(cupon ? { cupon } : {}), // si se aplicó un descuento, el servidor debe recibir el mismo código para que total_esperado coincida
    metodo_pago: form.metodo,
    costo_envio: costoEnvio,
    total_esperado: total,
    items: items.map((i) => ({ producto_id: i.productoId, variante_id: i.varianteId, cantidad: i.cantidad, precio_unitario: i.precio })),
  };
}

/** Unifica la respuesta del servidor con lo que el cliente tenía en el carrito (nombres y tamaños). */
export function normalizarPedido(resp, items, { costoEnvio, form }) {
  const delCarrito = Object.fromEntries(items.map((i) => [`${i.productoId}-${i.varianteId}`, i]));
  const lineas = (resp.items?.length ? resp.items : items.map((i) => ({
    producto_id: i.productoId, variante_id: i.varianteId, cantidad: i.cantidad, precio_unitario_historico: i.precio,
  }))).map((l) => {
    const c = delCarrito[`${l.producto_id}-${l.variante_id}`];
    return {
      producto_id: l.producto_id, variante_id: l.variante_id,
      nombre: l.nombre_producto ?? l.nombre ?? c?.nombre ?? "Pizza", variante: l.nombre_variante ?? l.variante ?? c?.tamano ?? "",
      cantidad: l.cantidad, precio_unitario_historico: Number(l.precio_unitario_historico ?? l.precio_unitario ?? c?.precio ?? 0),
    };
  });
  const subtotal = lineas.reduce((s, l) => s + l.precio_unitario_historico * l.cantidad, 0);
  return {
    id: resp.id, codigo: resp.codigo ?? null, estado: resp.estado ?? "PENDIENTE", creado_en: resp.creado_en ?? new Date().toISOString(),
    total: Number(resp.total ?? subtotal + costoEnvio), costo_envio: Number(resp.costo_envio ?? costoEnvio),
    descuento: Number(resp.descuento ?? 0),
    nombre_cliente: resp.nombre_cliente ?? form.nombre, items: lineas,
  };
}
