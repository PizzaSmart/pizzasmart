import { render, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { pedirJson } from "../api/cliente.js";
import { guardarSesion } from "../lib/sesion.js";
import { AuthProvider } from "./AuthContext.jsx";
import { ToastProvider } from "./Toast.jsx";

const JWT = (minutos = 60) => `x.${btoa(JSON.stringify({ sub: "1", rol: "ADMIN", exp: Math.floor(Date.now() / 1000) + minutos * 60 }))}.y`;

// Al recargar (F5) una pantalla del panel, su useEffect pide datos antes que el del proveedor de sesión.
// La primera petición debe salir ya con el token (antes salía sin él y el servidor respondía 401).
describe("sesión al recargar la página", () => {
  it("la primera petición de una pantalla hija lleva el token guardado", async () => {
    guardarSesion({ token: JWT(), usuario: { id: 1, nombre: "Andrea Mora", email: "admin@pizzasmart.co", rol: "ADMIN" } }, true);
    globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => [] }));
    function Pantalla() {
      useEffect(() => { pedirJson("/pedidos?limite=200", { conToken: true }); }, []);
      return null;
    }
    render(<MemoryRouter><ToastProvider><AuthProvider><Pantalla /></AuthProvider></ToastProvider></MemoryRouter>);
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    expect(globalThis.fetch.mock.calls[0][1].headers.Authorization).toMatch(/^Bearer x\./);
  });
});
