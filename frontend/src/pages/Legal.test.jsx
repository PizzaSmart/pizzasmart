import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Privacidad, Terminos } from "./Legal.jsx";

test("la página de términos tiene contenido y un enlace de regreso", () => {
  render(<MemoryRouter><Terminos /></MemoryRouter>);
  expect(screen.getByRole("heading", { level: 1, name: "Términos del servicio" })).toBeInTheDocument();
  expect(screen.getByText(/proyecto académico/i)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Volver al menú/ })).toHaveAttribute("href", "/menu");
});

test("la página de privacidad explica qué datos se usan", () => {
  render(<MemoryRouter><Privacidad /></MemoryRouter>);
  expect(screen.getByRole("heading", { level: 1, name: "Política de privacidad" })).toBeInTheDocument();
  expect(screen.getByText(/No se almacenan datos de tarjetas/)).toBeInTheDocument();
});
