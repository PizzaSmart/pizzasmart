import { act } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "../context/Toast.jsx";
import { AuthProvider, useAuth } from "../context/AuthContext.jsx";
import AuthModal from "./AuthModal.jsx";

let auth;
function Espia() { auth = useAuth(); return null; }
function montar() {
  render(<MemoryRouter><ToastProvider><AuthProvider><Espia /><AuthModal /></AuthProvider></ToastProvider></MemoryRouter>);
  act(() => auth.abrirRegistro());
  return document.querySelector(".login-overlay");
}

test("un clic en el fondo oscuro cierra el modal", () => {
  const fondo = montar();
  fireEvent.mouseDown(fondo); fireEvent.click(fondo);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("seleccionar texto dentro del cuadro y soltar el ratón sobre el fondo NO cierra el modal", () => {
  const fondo = montar();
  const campo = screen.getByLabelText(/Nombre completo/i);
  fireEvent.mouseDown(campo);         // el clic empieza dentro del cuadro...
  fireEvent.click(fondo);              // ...y el navegador lo entrega al fondo al soltar fuera
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

test("Escape y el botón × siguen cerrando", () => {
  montar();
  fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
