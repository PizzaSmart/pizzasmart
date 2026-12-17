import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Footer from "./Footer.jsx";

const montar = () => render(<MemoryRouter><Footer /></MemoryRouter>);

test("Términos y Privacidad llevan a sus páginas", () => {
  montar();
  expect(screen.getByRole("link", { name: "Términos" })).toHaveAttribute("href", "/terminos");
  expect(screen.getByRole("link", { name: "Privacidad" })).toHaveAttribute("href", "/privacidad");
});

test("novedades: un correo inválido muestra el aviso y el campo sigue ahí", async () => {
  montar();
  await userEvent.type(screen.getByLabelText("Correo electrónico"), "no-es-un-correo");
  await userEvent.click(screen.getByRole("button", { name: "Suscribirme" }));
  expect(screen.getByRole("alert")).toHaveTextContent("correo válido");
  expect(screen.getByLabelText("Correo electrónico")).toBeInTheDocument();
});

test("novedades: al enviar un correo válido el campo desaparece y se agradece", async () => {
  montar();
  await userEvent.type(screen.getByLabelText("Correo electrónico"), "ana@correo.co{enter}");
  expect(screen.getByRole("status")).toHaveTextContent("¡Gracias por suscribirte!");
  expect(screen.queryByLabelText("Correo electrónico")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Suscribirme" })).not.toBeInTheDocument();
});

test("la dirección del local sale del servidor (la que guarda el administrador)", async () => {
  globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ nombre: "PizzaSmart", direccion: "Parque Águeda Gallardo, Pamplona" }) }));
  montar();
  expect(await screen.findByText("Parque Águeda Gallardo, Pamplona")).toBeInTheDocument();
  expect(screen.queryByText(/Calle 106/)).not.toBeInTheDocument();
});

test("novedades: rechaza texto con etiquetas y correos demasiado largos", async () => {
  montar();
  await userEvent.type(screen.getByLabelText("Correo electrónico"), "<script>alert(1)</script>@test.com{enter}");
  expect(screen.getByRole("alert")).toHaveTextContent("correo válido");
  await userEvent.clear(screen.getByLabelText("Correo electrónico"));
  await userEvent.type(screen.getByLabelText("Correo electrónico"), `${"a".repeat(160)}@test.com{enter}`);
  expect(screen.getByRole("alert")).toHaveTextContent("correo válido");
});
