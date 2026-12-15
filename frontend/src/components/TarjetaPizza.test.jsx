import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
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

test("un clic en cualquier parte de la tarjeta abre el detalle de la pizza", () => {
  render(
    <MemoryRouter initialEntries={["/menu"]}>
      <Routes>
        <Route path="/menu" element={<TarjetaPizza producto={pizza} categoria="Especiales" />} />
        <Route path="/pizza/:id" element={<p>Detalle abierto</p>} />
      </Routes>
    </MemoryRouter>
  );
  fireEvent.click(screen.getByAltText("Pizza Hawaiana"));
  expect(screen.getByText("Detalle abierto")).toBeInTheDocument();
});

test("el botón «Ver detalle» también abre el detalle (una sola navegación)", () => {
  render(
    <MemoryRouter initialEntries={["/menu"]}>
      <Routes>
        <Route path="/menu" element={<TarjetaPizza producto={pizza} categoria="Especiales" />} />
        <Route path="/pizza/:id" element={<p>Detalle abierto</p>} />
      </Routes>
    </MemoryRouter>
  );
  fireEvent.click(screen.getByRole("button", { name: /Ver detalle de Hawaiana/ }));
  expect(screen.getByText("Detalle abierto")).toBeInTheDocument();
});
