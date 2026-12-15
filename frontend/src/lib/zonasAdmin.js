/** Lógica pura de la pestaña «Costo de envío» (T4-31). */
import { aNumero, cuerpoZona, validarZona } from "./validacionAdmin.js";

const texto = (n) => String(n ?? "");
/** Fila editable a partir de una zona del servidor. `clave` identifica la fila aunque aún no tenga id. */
export const filaDesdeZona = (z) => ({ clave: `z${z.id}`, id: z.id, nombre: z.nombre, km_min: texto(Number(z.km_min)), km_max: texto(Number(z.km_max)), precio: texto(Number(z.precio)), activo: z.activo, tiene_pedidos: z.tiene_pedidos });
let contador = 0;
export const filaNueva = (ultimoKm = 0) => ({ clave: `n${++contador}`, id: null, nombre: "", km_min: texto(Number(ultimoKm) || 0), km_max: "", precio: "", activo: true, tiene_pedidos: false });

const firma = (f) => JSON.stringify([f.nombre.trim(), aNumero(f.km_min), aNumero(f.km_max), aNumero(f.precio), f.activo]);
/** Las filas que hay que enviar: las nuevas y las que cambiaron respecto a lo cargado. */
export const filasCambiadas = (filas, originales) => filas.filter((f) => f.id === null || firma(f) !== firma(originales.find((o) => o.id === f.id) ?? {}));

/** Valida TODAS las filas entre sí (un cruce puede venir de dos filas editadas a la vez). { [clave]: errores } */
export function validarFilas(filas) {
  const salida = {};
  filas.forEach((f) => {
    const otras = filas.filter((o) => o.clave !== f.clave).map((o) => ({ id: o.clave, nombre: o.nombre, km_min: aNumero(o.km_min), km_max: aNumero(o.km_max), activo: o.activo }));
    const { errores } = validarZona(f, otras, f.clave);
    if (Object.keys(errores).length) salida[f.clave] = errores;
  });
  return salida;
}

/** Guarda las filas cambiadas una por una. Como el servidor valida cada PUT contra lo ya guardado, un intercambio de
 *  rangos puede chocar de forma pasajera: lo que falle por «se cruza» se reintenta cuando ya se guardó el resto.
 *  Devuelve { guardadas: [clave], fallos: { clave: ErrorApi } }. */
export async function guardarFilas(filas, { crear, actualizar }) {
  let pendientes = [...filas];
  const guardadas = [];
  let fallos = {};
  for (let ronda = 0; ronda < filas.length + 1 && pendientes.length; ronda += 1) {
    const siguientes = [];
    fallos = {};
    for (const f of pendientes) {
      try {
        if (f.id === null) await crear(cuerpoZona(f)); else await actualizar(f.id, cuerpoZona(f));
        guardadas.push(f.clave);
      } catch (e) {
        siguientes.push(f);
        fallos[f.clave] = e;
      }
    }
    if (siguientes.length === pendientes.length) break; // sin progreso: los errores son definitivos
    pendientes = siguientes;
  }
  return { guardadas, fallos };
}
