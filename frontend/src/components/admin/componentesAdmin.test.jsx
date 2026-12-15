import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BotonEliminar from "./BotonEliminar.jsx";
import Campo from "./Campo.jsx";
import ModalAdmin from "./ModalAdmin.jsx";

test("Campo une el error con el campo para el lector de pantalla", () => {
  render(<Campo etiqueta="Nombre" error="Escribe el nombre.">{(p) => <input {...p} />}</Campo>);
  const campo = screen.getByLabelText("Nombre");
  expect(campo).toHaveAttribute("aria-invalid", "true");
  expect(campo).toHaveAccessibleDescription("Escribe el nombre.");
  expect(screen.getByRole("alert")).toHaveTextContent("Escribe el nombre.");
});

test("Campo sin error muestra la ayuda y no marca el campo", () => {
  render(<Campo etiqueta="Código" ayuda="De 3 a 30 caracteres.">{(p) => <input {...p} />}</Campo>);
  expect(screen.getByLabelText("Código")).not.toHaveAttribute("aria-invalid");
  expect(screen.getByLabelText("Código")).toHaveAccessibleDescription("De 3 a 30 caracteres.");
});

test("BotonEliminar deshabilitado muestra el motivo junto al botón", () => {
  const onConfirmar = vi.fn();
  render(<BotonEliminar nombre="Clásicas" motivo="No se puede eliminar: tiene 3 productos." onConfirmar={onConfirmar} />);
  const boton = screen.getByRole("button", { name: "Eliminar Clásicas" });
  expect(boton).toBeDisabled();
  expect(boton).toHaveAccessibleDescription("No se puede eliminar: tiene 3 productos.");
  expect(screen.getByText("No se puede eliminar: tiene 3 productos.")).toBeVisible();
});

test("BotonEliminar pide un segundo paso y se puede cancelar", async () => {
  const onConfirmar = vi.fn();
  render(<BotonEliminar nombre="VERANO" onConfirmar={onConfirmar} />);
  await userEvent.click(screen.getByRole("button", { name: "Eliminar VERANO" }));
  expect(onConfirmar).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(screen.getByRole("button", { name: "Eliminar VERANO" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Eliminar VERANO" }));
  await userEvent.click(screen.getByRole("button", { name: "¿Seguro? Eliminar" }));
  expect(onConfirmar).toHaveBeenCalledTimes(1);
});

test("BotonEliminar vuelve solo al estado normal a los 5 segundos", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  render(<BotonEliminar nombre="X" onConfirmar={() => {}} />);
  await userEvent.click(screen.getByRole("button", { name: "Eliminar X" }));
  expect(screen.getByRole("button", { name: "¿Seguro? Eliminar" })).toBeInTheDocument();
  await vi.advanceTimersByTimeAsync(5100);
  expect(screen.queryByRole("button", { name: "¿Seguro? Eliminar" })).not.toBeInTheDocument();
  vi.useRealTimers();
});

test("ModalAdmin enfoca el primer campo y se cierra con Escape (si no está ocupado)", async () => {
  const onCerrar = vi.fn();
  const { rerender } = render(<ModalAdmin titulo="Crear" onCerrar={onCerrar}><input aria-label="Nombre" /></ModalAdmin>);
  expect(screen.getByLabelText("Nombre")).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  expect(onCerrar).toHaveBeenCalledTimes(1);
  rerender(<ModalAdmin titulo="Crear" ocupado onCerrar={onCerrar}><input aria-label="Nombre" /></ModalAdmin>);
  await userEvent.keyboard("{Escape}");
  expect(onCerrar).toHaveBeenCalledTimes(1);
});
