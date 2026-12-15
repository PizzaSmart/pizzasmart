/** Reglas y mensajes de los formularios de administración (T4-30). Documento: docs/diseno/REGLAS_FORMULARIOS_ADMIN_T4-30.md
 *  Todas las funciones son puras. `validarX` devuelve { valido, errores: { campo: "mensaje" } }; el servidor repite estas reglas. */

const vacio = (v) => String(v ?? "").trim() === "";
/** "5.000" y "5,5" se entienden como números; "abc" y "" dan NaN. */
export const aNumero = (v) => {
  const t = String(v ?? "").trim().replace(/\s/g, "");
  if (t === "") return NaN;
  const normal = /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, "") : t.replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(normal) ? Number(normal) : NaN;
};
const resultado = (errores) => ({ valido: Object.keys(errores).length === 0, errores });
const km = (n) => String(Number(n)).replace(".", ",");

/* ------------------------------------------------------------------------------------------ Zonas de envío */
/** ¿Dos zonas activas cubren los mismos kilómetros? Cada zona es el intervalo (desde, hasta]: 0–3 y 3–6 no se cruzan. */
export const seCruzan = (a, b) => a.km_min < b.km_max && b.km_min < a.km_max;

export function validarZona(f, otras = [], idPropio = null) {
  const e = {};
  const nombre = String(f.nombre ?? "").trim();
  if (!nombre) e.nombre = "Escribe el nombre de la zona.";
  else if (nombre.length > 60) e.nombre = "Máximo 60 caracteres.";
  else if (otras.some((z) => z.id !== idPropio && z.nombre.trim().toLowerCase() === nombre.toLowerCase())) e.nombre = "Ya existe una zona con ese nombre.";

  const desde = aNumero(f.km_min);
  const hasta = aNumero(f.km_max);
  const tarifa = aNumero(f.precio);
  if (vacio(f.km_min) || Number.isNaN(desde)) e.km_min = "Escribe un número.";
  else if (desde < 0) e.km_min = "Los kilómetros no pueden ser negativos.";
  else if (desde > 999) e.km_min = "Máximo 999 km.";
  if (vacio(f.km_max) || Number.isNaN(hasta)) e.km_max = "Escribe un número.";
  else if (hasta < 0) e.km_max = "Los kilómetros no pueden ser negativos.";
  else if (hasta > 999) e.km_max = "Máximo 999 km.";
  else if (!e.km_min && hasta <= desde) e.km_max = `Debe ser mayor que los km de inicio (${km(desde)}).`;
  if (vacio(f.precio) || Number.isNaN(tarifa)) e.precio = "Escribe un valor en pesos.";
  else if (tarifa < 0) e.precio = "La tarifa no puede ser negativa.";
  else if (Math.round(tarifa * 100) !== tarifa * 100 || tarifa > 99999999) e.precio = "Escribe un valor en pesos (hasta 2 decimales).";

  if (!e.km_min && !e.km_max && f.activo !== false) {
    const propia = { km_min: desde, km_max: hasta };
    const choque = otras.find((z) => z.id !== idPropio && z.activo !== false && seCruzan(propia, { km_min: Number(z.km_min), km_max: Number(z.km_max) }));
    if (choque) e.km_min = `Se cruza con «${choque.nombre}» (${km(choque.km_min)}–${km(choque.km_max)} km). Ajusta los kilómetros.`;
  }
  return resultado(e);
}

/** Cuerpo de POST/PUT de zona a partir del formulario ya validado. */
export const cuerpoZona = (f) => ({ nombre: String(f.nombre).trim(), km_min: aNumero(f.km_min), km_max: aNumero(f.km_max), precio: aNumero(f.precio), activo: f.activo !== false });

/* ------------------------------------------------------------------------------------------ Categorías */
export function validarCategoria(f, otras = [], idPropio = null) {
  const e = {};
  const nombre = String(f.nombre ?? "").trim();
  if (!nombre) e.nombre = "Escribe el nombre de la categoría.";
  else if (nombre.length > 100) e.nombre = "Máximo 100 caracteres.";
  else if (otras.some((c) => c.id !== idPropio && c.nombre.trim().toLowerCase() === nombre.toLowerCase())) e.nombre = "Ya existe una categoría con ese nombre.";
  if (!vacio(f.orden)) {
    const n = aNumero(f.orden);
    if (!Number.isInteger(n) || n < 0 || n > 999) e.orden = "El orden va de 0 a 999.";
  }
  return resultado(e);
}
export const cuerpoCategoria = (f) => ({ nombre: String(f.nombre).trim(), descripcion: String(f.descripcion ?? "").trim() || null, orden: vacio(f.orden) ? 0 : aNumero(f.orden), activo: f.activo !== false });

/* ------------------------------------------------------------------------------------------ Cupones */
const CODIGO_CUPON = /^[A-Z0-9_-]{3,30}$/;
export function validarCupon(f, existentes = []) {
  const e = {};
  const codigo = String(f.codigo ?? "").trim().toUpperCase();
  if (!CODIGO_CUPON.test(codigo)) e.codigo = codigo ? "Usa de 3 a 30 letras, números, guion o guion bajo." : "Escribe el código del cupón.";
  else if (existentes.some((c) => c.codigo.toUpperCase() === codigo)) e.codigo = "Ya existe un cupón con ese código.";
  const p = aNumero(f.porcentaje);
  if (!Number.isInteger(p) || p < 1 || p > 100) e.porcentaje = "El descuento va de 1 % a 100 %.";
  return resultado(e);
}
export const cuerpoCupon = (f) => ({ codigo: String(f.codigo).trim().toUpperCase(), porcentaje: aNumero(f.porcentaje), activo: f.activo !== false });

/* ------------------------------------------------------------------------------------------ Usuarios */
export const esCorreoValido = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v ?? "").trim());
export function validarUsuario(f, existentes = []) {
  const e = {};
  const nombre = String(f.nombre ?? "").trim();
  if (!nombre) e.nombre = "Escribe el nombre.";
  else if (nombre.length > 100) e.nombre = "Máximo 100 caracteres.";
  const correo = String(f.email ?? "").trim().toLowerCase();
  if (!esCorreoValido(correo)) e.email = "Escribe un correo válido, por ejemplo nombre@pizzasmart.co.";
  else if (existentes.some((u) => u.email.toLowerCase() === correo)) e.email = "Ya existe una cuenta con ese correo.";
  const clave = String(f.password ?? "");
  if (clave.length < 8) e.password = "Usa al menos 8 caracteres.";
  else if (clave.length > 128) e.password = "Máximo 128 caracteres.";
  if (!["EMPLEADO", "ADMIN"].includes(f.rol)) e.rol = "Elige un rol.";
  return resultado(e);
}
export const cuerpoUsuario = (f) => ({ nombre: String(f.nombre).trim(), email: String(f.email).trim().toLowerCase(), password: String(f.password), rol: f.rol });

/* ------------------------------------------------------------------------------------------ Textos legibles */
export const ROLES = { ADMIN: "Administrador", EMPLEADO: "Empleado", CLIENTE: "Cliente" };
export const etiquetaRol = (rol) => ROLES[rol] ?? rol;
export const etiquetaActivo = (activo) => (activo ? "Activo" : "Inactivo");
export const etiquetaEntrega = (tipo) => (tipo === "RECOGER" ? "Recoger en el local" : "Domicilio");

/* ------------------------------------------------------------------------------------------ Motivos de «Eliminar» */
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
/** Texto del motivo cuando Eliminar no se puede usar; `null` si se puede. */
export const motivoNoEliminarCategoria = (c) => (c.total_productos > 0 ? `No se puede eliminar: tiene ${plural(c.total_productos, "producto", "productos")}. Desactívala o muévelos.` : null);
export const motivoNoEliminarCupon = (c) => (c.veces_usado > 0 ? `Usado en ${plural(c.veces_usado, "pedido", "pedidos")}: no se puede eliminar, desactívalo.` : null);

/* ------------------------------------------------------------------------------------------ Errores del servidor */
/** Convierte `detalles` de un 422 (campo "body.nombre" o "nombre") en { nombre: "mensaje" }. */
export function erroresDelServidor(detalles = []) {
  const por = {};
  for (const d of detalles) {
    const campo = String(d.campo ?? "").replace(/^body\./, "");
    if (campo && !(campo in por)) por[campo] = d.mensaje;
  }
  return por;
}
/** Un 409 de «nombre/código/correo repetido» se pinta junto a su campo; `campoConflicto` lo decide cada formulario. */
export function errorParaCampos(error, campoConflicto) {
  if (!error) return { campos: {}, general: null };
  if (error.esConflicto && campoConflicto) return { campos: { [campoConflicto]: error.message }, general: null };
  const campos = error.esValidacion ? erroresDelServidor(error.detalles) : {};
  return { campos, general: Object.keys(campos).length ? null : error.message };
}
