/** Cliente HTTP mínimo. Convierte los errores de la API en ErrorApi.
 *  Formato de error del backend: {"error": {"codigo", "mensaje", "detalles"}} (backend/README.md)
 *  Sprint 2: añade método/cuerpo JSON, token Bearer y manejo de 401/403 (T2-07). */
import { MODO_DEMO, demoFetch } from "./demo.js";

const BASE = (import.meta.env.VITE_API_URL ?? "http://localhost:8000/api/v1").replace(/\/$/, "");

export class ErrorApi extends Error {
  constructor(mensaje, { status = 0, codigo = "SIN_CONEXION", detalles = [] } = {}) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
    this.detalles = detalles;
  }
  get esNoEncontrado() { return this.status === 404; }
  get esRed() { return this.codigo === "SIN_CONEXION"; }
  get esNoAutenticado() { return this.status === 401; }
  get esProhibido() { return this.status === 403; }
  get esConflicto() { return this.status === 409; }
  get esValidacion() { return this.status === 422; }
}

/** AuthContext registra aquí cómo leer el token y qué hacer si el servidor responde 401. */
let enlaceSesion = { obtenerToken: () => null, alExpirar: () => {} };
export const configurarSesionApi = (enlace) => { enlaceSesion = { ...enlaceSesion, ...enlace }; };

export async function pedirJson(ruta, { signal, metodo = "GET", cuerpo, conToken = false } = {}) {
  const token = conToken ? enlaceSesion.obtenerToken() : null;
  const headers = { Accept: "application/json" };
  if (cuerpo !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const init = { method: metodo, signal, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) };

  let resp;
  try {
    resp = MODO_DEMO ? await demoFetch(ruta, init) : await fetch(`${BASE}${ruta}`, init);
  } catch (e) {
    if (e.name === "AbortError") throw e;
    throw new ErrorApi("No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.");
  }
  if (!resp.ok) {
    let cuerpoError = null;
    try { cuerpoError = (await resp.json()).error; } catch { /* respuesta sin JSON */ }
    const porDefecto =
      resp.status === 401 ? "Tu sesión no es válida o venció. Inicia sesión de nuevo."
      : resp.status === 403 ? "No tienes permiso para realizar esta acción."
      : "Ocurrió un error inesperado. Intenta de nuevo.";
    const error = new ErrorApi(cuerpoError?.mensaje ?? porDefecto, {
      status: resp.status,
      codigo: cuerpoError?.codigo ?? "ERROR_HTTP",
      detalles: cuerpoError?.detalles ?? [],
    });
    // Un 401 con token enviado significa «sesión vencida»; sin token es una credencial errónea (login).
    if (resp.status === 401 && token) enlaceSesion.alExpirar();
    throw error;
  }
  return resp.status === 204 ? null : resp.json();
}
