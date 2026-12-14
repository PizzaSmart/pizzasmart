import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import TarjetaPizza, { IMAGEN_RESPALDO } from "./TarjetaPizza.jsx";

const pizza = { id: 7, nombre: "Hawaiana", descripcion: "x", precio_base: 38000, disponible: true, imagen_url: "/img/pizza-7.jpg" };

test("si la imagen del producto no existe se muestra la imagen genérica (no el icono roto)", () => {
  render(<MemoryRouter><TarjetaPizza producto={pizza} categoria="Especiales" /></MemoryRouter>);
  const img = screen.getByAltText("Pizza Hawaiana");
  fireEvent.error(img);
  expect(img.src.endsWith(IMAGEN_RESPALDO)).toBe(true);
  fireEvent.error(img); // si también falla el respaldo no entra en bucle
  expect(img.src.endsWith(IMAGEN_RESPALDO)).toBe(true);
});
