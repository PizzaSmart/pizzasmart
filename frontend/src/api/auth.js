import { pedirJson } from "./cliente.js";

/** Contrato asumido con T2-12/T2-13 (ver docs/sprint2/CONTRATO_API_SPRINT2.md):
 *  POST /auth/login {email, password} -> {access_token, token_type, usuario: {id, nombre, email, rol}}
 *  POST /auth/registro {nombre, email, password} -> igual que login (crea un CLIENTE) */
export const iniciarSesion = (email, password) =>
  pedirJson("/auth/login", { metodo: "POST", cuerpo: { email, password } });

export const registrarCliente = (nombre, email, password) =>
  pedirJson("/auth/registro", { metodo: "POST", cuerpo: { nombre, email, password } });

/** «Mi cuenta» (requieren sesión; piden la contraseña actual):
 *  PATCH /auth/me/password {password_actual, password_nueva, confirmar_password} -> {mensaje}
 *  PATCH /auth/me/email {email_nuevo, password_actual} -> usuario actualizado */
export const cambiarPassword = (datos) =>
  pedirJson("/auth/me/password", { metodo: "PATCH", cuerpo: datos, conToken: true });

export const cambiarEmail = (datos) =>
  pedirJson("/auth/me/email", { metodo: "PATCH", cuerpo: datos, conToken: true });
