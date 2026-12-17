import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext.jsx";
import { ToastProvider } from "../context/Toast.jsx";
import Panel from "./Panel.jsx";

const token = "a.eyJleHAiOjk5OTk5OTk5OTl9.c";
afterEach(() => { sessionStorage.clear(); vi.restoreAllMocks(); });

test.each([["ADMIN", "Andrea Mora", "Administrador"], ["EMPLEADO", "Carlos Ibarra", "Empleado"]])("%s puede abrir su perfil desde el menú lateral del panel", async (rol, nombre, etiqueta) => {
  globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => [] }));
  sessionStorage.setItem("pizzasmart.sesion", JSON.stringify({ token, usuario: { id: 3, nombre, email: `${rol.toLowerCase()}@pizzasmart.co`, rol } }));
  render(<MemoryRouter initialEntries={["/panel/pedidos"]}><ToastProvider><AuthProvider><Panel /></AuthProvider></ToastProvider></MemoryRouter>);
  await userEvent.click(screen.getByRole("button", { name: /Mi cuenta: ver perfil/ }));
  expect(screen.getByRole("dialog", { name: nombre })).toBeInTheDocument();
  expect(screen.getByText(`${rol.toLowerCase()}@pizzasmart.co · ${etiqueta}`)).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
