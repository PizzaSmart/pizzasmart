/** Precio en pesos colombianos: 38900 -> "$ 38.900" */
export const precio = (n) => `$ ${Math.round(Number(n)).toLocaleString("es-CO")}`;

/** Diámetro por tamaño (wireframe T1-02). Si el nombre no está, no se muestra. */
const CM = { pequeña: 25, personal: 25, mediana: 33, grande: 40, familiar: 40 };
export const centimetros = (nombreVariante) => CM[nombreVariante.trim().toLowerCase()] ?? null;

/** Las imágenes de la BD son rutas relativas a /public o URLs absolutas. */
export const urlImagen = (u) => u || null;

/** Mediana es el tamaño por defecto; si no existe, el primero. */
export const variantePorDefecto = (variantes) =>
  variantes.find((v) => v.nombre.toLowerCase() === "mediana") ?? variantes[0] ?? null;

/* Fechas del servidor. PostgreSQL guarda TIMESTAMP sin zona (hora UTC, ver backend/app/core/database.py) y la API las
 * envía sin «Z»: el navegador las leería como hora local y el pedido saldría 5 horas adelantado en Colombia.
 * Aquí se interpretan como UTC y se muestran siempre en hora de Colombia. */
export const ZONA_HORARIA = "America/Bogota";

export function aFecha(valor) {
  if (valor instanceof Date) return valor;
  const s = String(valor ?? "").trim();
  const sinZona = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(s) && !/(Z|[+-]\d{2}(:?\d{2})?)$/i.test(s);
  return new Date(sinZona ? `${s.replace(" ", "T")}Z` : s);
}

/** «15 dic, 12:08 p. m.» en hora de Colombia. */
export const fechaHoraColombia = (valor) =>
  aFecha(valor).toLocaleString("es-CO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: ZONA_HORARIA });

/** Solo números, espacios, «+» y guiones (teléfonos). Devuelve el valor limpio y si se quitó algo. */
export function limpiarTelefono(valor) {
  const limpio = String(valor ?? "").replace(/[^\d\s+-]/g, "");
  return { valor: limpio, quitoLetras: limpio !== String(valor ?? "") };
}
