import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext.jsx";
import { ToastProvider } from "../context/Toast.jsx";
import { CartProvider } from "../context/CartContext.jsx";
import Header from "./Header.jsx";

const sesion = { token: "a.eyJleHAiOjk5OTk5OTk5OTl9.c", usuario: { id: 9, nombre: "Ana Prueba", email: "ana@example.com", rol: "CLIENTE" } };
const resp = (cuerpo, status = 200) => ({ ok: status < 400, status, json: async () => cuerpo });

function abrir() {
  sessionStorage.setItem("pizzasmart.sesion", JSON.stringify(sesion));
  return render(<MemoryRouter><ToastProvider><AuthProvider><CartProvider><Header /></CartProvider></AuthProvider></ToastProvider></MemoryRouter>);
}
afterEach(() => { sessionStorage.clear(); vi.restoreAllMocks(); });

test("al tocar el usuario se abre «Mi cuenta» con las opciones de contraseña y correo", async () => {
  abrir();
  await userEvent.click(screen.getByRole("button", { name: /Mi cuenta: cambiar contraseña o correo/ }));
  expect(screen.getByRole("dialog", { name: "Ana Prueba" })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Cambiar contraseña" })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("tab", { name: "Cambiar correo" })).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("cambiar contraseña: valida en pantalla y envía la actual y la nueva", async () => {
  globalThis.fetch = vi.fn(async () => resp({ mensaje: "Contraseña actualizada." }));
  abrir();
  await userEvent.click(screen.getByRole("button", { name: /Mi cuenta:/ }));
  await userEvent.type(screen.getByLabelText("Contraseña actual"), "ClaveVieja123");
  await userEvent.type(screen.getByLabelText("Contraseña nueva"), "NuevaClave456");
  await userEvent.type(screen.getByLabelText("Confirmar contraseña nueva"), "Distinta789");
  await userEvent.click(screen.getByRole("button", { name: /Guardar contraseña/ }));
  expect(await screen.findByText("Las contraseñas no coinciden.")).toBeInTheDocument();
  expect(globalThis.fetch).not.toHaveBeenCalled();

  await userEvent.clear(screen.getByLabelText("Confirmar contraseña nueva"));
  await userEvent.type(screen.getByLabelText("Confirmar contraseña nueva"), "NuevaClave456");
  await userEvent.click(screen.getByRole("button", { name: /Guardar contraseña/ }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  const [url, init] = globalThis.fetch.mock.calls[0];
  expect(String(url)).toMatch(/\/auth\/me\/password$/);
  expect(init.method).toBe("PATCH");
  expect(JSON.parse(init.body)).toEqual({ password_actual: "ClaveVieja123", password_nueva: "NuevaClave456", confirmar_password: "NuevaClave456" });
});

test("cambiar correo: actualiza el usuario de la sesión", async () => {
  globalThis.fetch = vi.fn(async () => resp({ id: 9, nombre: "Ana Prueba", email: "nuevo@example.com", rol: "CLIENTE" }));
  abrir();
  await userEvent.click(screen.getByRole("button", { name: /Mi cuenta:/ }));
  await userEvent.click(screen.getByRole("tab", { name: "Cambiar correo" }));
  await userEvent.type(screen.getByLabelText("Correo nuevo"), "Nuevo@Example.com");
  await userEvent.type(screen.getByLabelText("Contraseña actual"), "ClaveVieja123");
  await userEvent.click(screen.getByRole("button", { name: /Guardar correo/ }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(JSON.parse(globalThis.fetch.mock.calls[0][1].body)).toEqual({ email_nuevo: "nuevo@example.com", password_actual: "ClaveVieja123" });
  expect(JSON.parse(sessionStorage.getItem("pizzasmart.sesion")).usuario.email).toBe("nuevo@example.com");
});

test("si el servidor rechaza (cuenta demo o clave incorrecta) muestra su mensaje y no cierra", async () => {
  globalThis.fetch = vi.fn(async () => resp({ error: { codigo: "SIN_PERMISO", mensaje: "Las cuentas de demostración no se pueden modificar. Crea tu propia cuenta para probar esta opción." } }, 403));
  abrir();
  await userEvent.click(screen.getByRole("button", { name: /Mi cuenta:/ }));
  await userEvent.type(screen.getByLabelText("Contraseña actual"), "Cliente123*");
  await userEvent.type(screen.getByLabelText("Contraseña nueva"), "NuevaClave456");
  await userEvent.type(screen.getByLabelText("Confirmar contraseña nueva"), "NuevaClave456");
  await userEvent.click(screen.getByRole("button", { name: /Guardar contraseña/ }));
  expect(await screen.findByText(/cuentas de demostración no se pueden modificar/)).toBeInTheDocument();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

test("cuenta de demostración: muestra el perfil y explica por qué no se puede cambiar (sin formularios)", async () => {
  sessionStorage.setItem("pizzasmart.sesion", JSON.stringify({ ...sesion, usuario: { id: 1, nombre: "Camila Rojas", email: "cliente@pizzasmart.co", rol: "CLIENTE" } }));
  render(<MemoryRouter><ToastProvider><AuthProvider><CartProvider><Header /></CartProvider></AuthProvider></ToastProvider></MemoryRouter>);
  await userEvent.click(screen.getByRole("button", { name: /Mi cuenta:/ }));
  expect(screen.getByText("cliente@pizzasmart.co · Cliente")).toBeInTheDocument();
  expect(screen.getByText("Cuenta de demostración")).toBeInTheDocument();
  expect(screen.queryByLabelText("Contraseña actual")).not.toBeInTheDocument();
});

test("la ventana se dibuja fuera de la cabecera (en el body), para que no la corten sus efectos", async () => {
  abrir();
  await userEvent.click(screen.getByRole("button", { name: /Mi cuenta:/ }));
  expect(screen.getByRole("dialog").closest("header")).toBeNull();
});
