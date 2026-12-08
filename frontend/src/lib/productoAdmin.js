/** Lógica pura del formulario de productos del panel (T3-05 / T3-06, HU-06).
 *  Sin React ni red: así las reglas de validación se prueban solas (T3-06).
 *
 *  Modelo del backend (database/esquema.sql): `productos.precio_base` es el precio de la Mediana y cada
 *  variante guarda `precio_adicional` (puede ser negativo). El formulario del diseño (T3-03) edita el
 *  precio FINAL de cada tamaño; aquí se convierte en ambos sentidos. */

export const TAMANOS_INICIALES = [["Personal", "25 cm"], ["Mediana", "33 cm"], ["Familiar", "40 cm"]];
export const PRECIO_MAXIMO = 9_999_999;
export const MAX_NOMBRE = 100;

let contador = 0;
const claveNueva = () => `nueva-${Date.now()}-${contador++}`;

export const varianteVacia = (nombre = "", detalle = "") => ({ clave: claveNueva(), id: null, nombre, detalle, precio: "", activa: true });

export const formVacio = (categorias = []) => ({
  nombre: "",
  categoria_id: categorias[0]?.id ?? "",
  descripcion: "",
  ingredientes: "",
  disponible: true,
  imagen_url: "",
  variantes: TAMANOS_INICIALES.map(([n, d]) => varianteVacia(n, d)),
});

const nombreIngrediente = (i) => (typeof i === "string" ? i : i.nombre);

/** Producto del admin (GET /admin/productos) -> valores del formulario. */
export const formDesdeProducto = (p) => ({
  nombre: p.nombre,
  categoria_id: p.categoria_id ?? p.categoria?.id ?? "",
  descripcion: p.descripcion ?? "",
  ingredientes: (p.ingredientes ?? []).map(nombreIngrediente).join(", "),
  disponible: p.disponible !== false,
  imagen_url: p.imagen_url ?? "",
  variantes: (p.variantes ?? []).map((v) => ({
    clave: `v${v.id}`,
    id: v.id,
    nombre: v.nombre,
    detalle: v.diametro_cm ? `${v.diametro_cm} cm` : "",
    precio: String(v.precio_total ?? Number(p.precio_base) + Number(v.precio_adicional ?? 0)),
    activa: v.activo !== false,
  })),
});

const norm = (s) => s.trim().toLowerCase();

/** Valida el formulario. `errores.variantes[i]` es el mensaje de la fila i ("" si está bien). */
export function validarProducto(form) {
  const errores = { nombre: "", categoria: "", variantes: [], general: "" };
  const nombre = form.nombre.trim();
  if (!nombre) errores.nombre = "Escribe el nombre del producto.";
  else if (nombre.length > MAX_NOMBRE) errores.nombre = `El nombre no puede pasar de ${MAX_NOMBRE} caracteres.`;
  if (form.categoria_id === "" || form.categoria_id === null) errores.categoria = "Elige una categoría.";

  const vistos = new Map();
  errores.variantes = form.variantes.map((v, i) => {
    const tam = norm(v.nombre);
    if (!tam) return "Indica el tamaño.";
    if (vistos.has(tam)) return "Ya hay otra variante con ese tamaño.";
    vistos.set(tam, i);
    if (v.precio === "" || v.precio === null) return "Indica un precio.";
    const n = Number(v.precio);
    if (Number.isNaN(n)) return "El precio debe ser un número.";
    if (n <= 0) return "El precio debe ser mayor que cero.";
    if (!Number.isInteger(n)) return "Usa pesos enteros, sin decimales.";
    if (n > PRECIO_MAXIMO) return "El precio es demasiado alto.";
    return "";
  });
  if (form.variantes.length === 0) errores.general = "Agrega al menos una variante.";
  else if (!form.variantes.some((v) => v.activa)) errores.general = "Deja activa al menos una variante: sin tamaños activos la pizza no se puede pedir.";

  const valido = !errores.nombre && !errores.categoria && !errores.general && errores.variantes.every((e) => !e);
  return { valido, errores };
}

const diametro = (detalle) => {
  const m = String(detalle ?? "").match(/\d+/);
  return m ? Number(m[0]) : null;
};

/** Formulario válido -> cuerpo para POST/PUT /admin/productos (ver docs/sprint3/CONTRATO_FRONTEND_SPRINT3.md). */
export function payloadProducto(form) {
  const variantes = form.variantes.map((v) => ({ ...v, precioNum: Number(v.precio) }));
  const base = (variantes.find((v) => norm(v.nombre) === "mediana") ?? variantes[0]).precioNum;
  const ingredientes = [...new Set(form.ingredientes.split(",").map((s) => s.trim()).filter(Boolean))];
  return {
    categoria_id: Number(form.categoria_id),
    nombre: form.nombre.trim(),
    descripcion: form.descripcion.trim() || null,
    imagen_url: form.imagen_url || null,
    disponible: form.disponible,
    ingredientes: ingredientes.map((nombre) => ({ nombre })), // el backend acepta ids o {nombre}; no texto suelto
    precio_base: base,
    variantes: variantes.map((v) => ({
      ...(v.id ? { id: v.id } : {}),
      nombre: v.nombre.trim(),
      diametro_cm: diametro(v.detalle),
      precio_adicional: v.precioNum - base,
      activo: v.activa,
    })),
  };
}

/** Estado visible en la lista (igual que el mockup): Activo | No disponible | Inactivo. */
export const estadoProducto = (p) => (p.activo === false ? "Inactivo" : p.disponible === false ? "No disponible" : "Activo");
export const claseEstado = (p) => (p.activo === false ? "status off" : p.disponible === false ? "status attention" : "status");

/** Convierte los errores 422 del servidor ({campo, mensaje}) en mensajes por campo. */
export function erroresDelServidor(detalles = []) {
  const por = {};
  for (const d of detalles) if (d?.campo) por[d.campo] = d.mensaje;
  return por;
}

const TIPOS_IMAGEN = ["image/jpeg", "image/png", "image/webp"];
export const MAX_BYTES_IMAGEN = 5 * 1024 * 1024;

/** Reduce una imagen a 900 px (JPEG) y la devuelve como data URL, como hace el mockup.
 *  Rechaza archivos que no son imagen o pesan más de 5 MB. */
export function prepararImagen(archivo) {
  return new Promise((resolver, rechazar) => {
    if (!TIPOS_IMAGEN.includes(archivo.type)) return rechazar(new Error("Sube una imagen JPG, PNG o WebP."));
    if (archivo.size > MAX_BYTES_IMAGEN) return rechazar(new Error("La imagen pesa más de 5 MB. Elige una más liviana."));
    const lector = new FileReader();
    lector.onerror = () => rechazar(new Error("No pudimos leer la imagen."));
    lector.onload = () => {
      const img = new Image();
      img.onerror = () => rechazar(new Error("El archivo no es una imagen válida."));
      img.onload = () => {
        const k = Math.min(1, 900 / Math.max(img.width, img.height));
        const lienzo = document.createElement("canvas");
        lienzo.width = Math.round(img.width * k);
        lienzo.height = Math.round(img.height * k);
        lienzo.getContext("2d").drawImage(img, 0, 0, lienzo.width, lienzo.height);
        resolver(lienzo.toDataURL("image/jpeg", 0.85));
      };
      img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  });
}
