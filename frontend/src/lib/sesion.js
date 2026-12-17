/** Sesión del cliente: el token JWT vive en sessionStorage (se borra al cerrar la pestaña) o,
 *  si el usuario desmarca «Mantener sesión temporal», solo en memoria. */
const CLAVE = "pizzasmart.sesion";

export const ROL_CLIENTE = "CLIENTE";
/** Las tres cuentas de demostración son públicas: el servidor no deja cambiarles el correo ni la contraseña. */
export const EMAILS_DEMO = ["cliente@pizzasmart.co", "empleado@pizzasmart.co", "admin@pizzasmart.co"];
export const esCuentaDemo = (email) => EMAILS_DEMO.includes(String(email ?? "").trim().toLowerCase());
export const esPersonal = (rol) => rol === "EMPLEADO" || rol === "ADMIN";
export const nombreRol = (rol) => ({ CLIENTE: "Cliente", EMPLEADO: "Empleado", ADMIN: "Administrador" }[rol] ?? rol);

/** Lee la fecha de expiración (en ms) del JWT; null si no se puede leer. */
export function expiracionDe(token) {
  try {
    const carga = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof carga.exp === "number" ? carga.exp * 1000 : null;
  } catch { return null; }
}
export const estaVencido = (token) => { const e = expiracionDe(token); return e !== null && e <= Date.now(); };

export function leerSesion() {
  try {
    const s = JSON.parse(sessionStorage.getItem(CLAVE));
    if (!s?.token || !s?.usuario || estaVencido(s.token)) { sessionStorage.removeItem(CLAVE); return null; }
    return s;
  } catch { return null; }
}
export function guardarSesion(s, persistir) {
  try { persistir ? sessionStorage.setItem(CLAVE, JSON.stringify(s)) : sessionStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
}
export function borrarSesion() { try { sessionStorage.removeItem(CLAVE); } catch { /* nada */ } }
