import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import EnvioPorDireccion from "./EnvioPorDireccion.jsx";
import { ErrorApi } from "../api/cliente.js";

// El mapa real (Leaflet) necesita un navegador de verdad: aquí se cambia por uno de mentira con un botón para «marcar el punto».
vi.mock("./MapaPunto.jsx", () => ({
  default: ({ punto, onPunto }) => (
    <div data-testid="mapa" data-punto={punto ? punto.join(",") : ""}>
      <button type="button" onClick={() => onPunto(7.38, -72.65)}>Marcar punto de prueba</button>
    </div>
  ),
}));

const OK = { direccion_encontrada: "Calle 6 # 5-23, Pamplona", distancia_km: "1.4", zona: { id: 1, nombre: "Zona cercana", precio: "5000.00" }, costo_envio: "5000.00", latitud: 7.377, longitud: -72.649, origen: "direccion" };
const DEL_MAPA = { ...OK, direccion_encontrada: "Calle 6 # 5-23", distancia_km: "2.1", zona: { id: 1, nombre: "Zona cercana", precio: "5000.00" }, origen: "mapa", latitud: 7.38, longitud: -72.65 };
let cambios;
beforeEach(() => { cambios = []; });

function Caja({ estimar, inicial = "Calle 6 # 5-23", onRecoger }) {
  const [dir, setDir] = useState(inicial);
  return (
    <>
      <input aria-label="Dirección" value={dir} onChange={(e) => setDir(e.target.value)} />
      <EnvioPorDireccion direccion={dir} estimar={estimar} onRecoger={onRecoger} onCambio={(i) => cambios.push(i)} />
    </>
  );
}
const ultimo = () => cambios[cambios.length - 1];
const T = { timeout: 4000 };

test("calcula al escribir y muestra km, zona, costo y el pin en el mapa", async () => {
  const estimar = vi.fn().mockResolvedValue(OK);
  render(<Caja estimar={estimar} />);
  expect(await screen.findByText(/Estás a 1,4 km · Zona cercana/, {}, T)).toBeInTheDocument();
  expect(ultimo()).toMatchObject({ listo: true, costo: 5000, km: 1.4, zona: "Zona cercana", estado: "resultado" });
  expect((await screen.findByTestId("mapa")).dataset.punto).toBe("7.377,-72.649");
});

test("si la dirección es muy corta no calcula, no hay mapa y el botón está desactivado", () => {
  const estimar = vi.fn();
  render(<Caja estimar={estimar} inicial="Cl 1" />);
  expect(screen.getByRole("button", { name: "Calcular envío" })).toBeDisabled();
  expect(screen.queryByTestId("mapa")).not.toBeInTheDocument();
  expect(ultimo()).toMatchObject({ listo: false, estado: "escribiendo" });
  expect(estimar).not.toHaveBeenCalled();
});

test("el botón «Calcular envío» calcula sin esperar", async () => {
  const estimar = vi.fn().mockResolvedValue(OK);
  render(<Caja estimar={estimar} />);
  await userEvent.click(screen.getByRole("button", { name: "Calcular envío" }));
  expect(await screen.findByText(/Estás a 1,4 km/)).toBeInTheDocument();
});

test("mover el pin recalcula con el punto marcado y lo dice", async () => {
  const estimar = vi.fn().mockResolvedValueOnce(OK).mockResolvedValueOnce(DEL_MAPA);
  render(<Caja estimar={estimar} />);
  await screen.findByText(/Estás a 1,4 km/, {}, T);
  await userEvent.click(await screen.findByRole("button", { name: "Marcar punto de prueba" }));
  expect(await screen.findByText(/Estás a 2,1 km/)).toBeInTheDocument();
  expect(screen.getByText("Calculado con el punto que marcaste en el mapa.")).toBeInTheDocument();
  expect(estimar).toHaveBeenLastCalledWith("Calle 6 # 5-23", expect.objectContaining({ latitud: 7.38, longitud: -72.65 }));
});

test("dirección no encontrada: muestra el motivo del servidor, ofrece el mapa y NO una lista de tarifas", async () => {
  const estimar = vi.fn().mockRejectedValueOnce(new ErrorApi("Esa dirección es muy general. Escribe la calle y el número.", { status: 422, codigo: "DIRECCION_NO_ENCONTRADA" })).mockResolvedValueOnce(DEL_MAPA);
  render(<Caja estimar={estimar} />);
  expect(await screen.findByText("No encontramos esa dirección", {}, T)).toBeInTheDocument();
  expect(screen.getByText(/muy general/)).toBeInTheDocument();
  expect(ultimo().listo).toBe(false);
  expect(screen.queryByLabelText(/zona de envío/i)).not.toBeInTheDocument();
  expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  await userEvent.click(await screen.findByRole("button", { name: "Marcar punto de prueba" }));
  await waitFor(() => expect(ultimo()).toMatchObject({ listo: true, costo: 5000, km: 2.1 }));
});

test("servicio no disponible (503): pide marcar el mapa, sin lista de zonas", async () => {
  const estimar = vi.fn().mockRejectedValue(new ErrorApi("Sin servicio", { status: 503, codigo: "SERVICIO_NO_DISPONIBLE" }));
  render(<Caja estimar={estimar} />);
  expect(await screen.findByText("No pudimos buscar la dirección ahora", {}, T)).toBeInTheDocument();
  expect(await screen.findByTestId("mapa")).toBeInTheDocument();
  expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  expect(ultimo().listo).toBe(false);
});

test("error de red también lleva al mapa", async () => {
  const estimar = vi.fn().mockRejectedValue(new ErrorApi("Sin conexión"));
  render(<Caja estimar={estimar} />);
  expect(await screen.findByTestId("mapa", {}, T)).toBeInTheDocument();
});

test("dirección de otra ciudad: avisa que solo se entrega en Pamplona y no queda lista", async () => {
  const estimar = vi.fn().mockRejectedValue(new ErrorApi("Esa dirección no está en Pamplona.", { status: 422, codigo: "FUERA_DE_CIUDAD" }));
  render(<Caja estimar={estimar} inicial="Carrera 7 # 72-41 Bogotá" />);
  expect(await screen.findByText("Solo entregamos en Pamplona", {}, T)).toBeInTheDocument();
  expect(ultimo()).toMatchObject({ listo: false, estado: "otraCiudad" });
});

test("fuera de cobertura: explica y ofrece recoger en el local", async () => {
  const estimar = vi.fn().mockRejectedValue(new ErrorApi("Tu dirección está a 17.3 km (máximo 15 km).", { status: 422, codigo: "FUERA_DE_COBERTURA", detalles: [{ campo: "direccion", mensaje: "maximo_km=15" }] }));
  const onRecoger = vi.fn();
  render(<Caja estimar={estimar} onRecoger={onRecoger} />);
  expect(await screen.findByText("Tu dirección queda fuera de nuestra cobertura", {}, T)).toBeInTheDocument();
  expect(screen.getByText("Estás a 17,3 km y llegamos hasta 15 km.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Recoger en el local" }));
  expect(onRecoger).toHaveBeenCalled();
});

test("cambiar la dirección descarta el resultado anterior y esconde el mapa", async () => {
  const estimar = vi.fn().mockResolvedValue(OK);
  render(<Caja estimar={estimar} />);
  await screen.findByText(/Estás a 1,4 km/, {}, T);
  await userEvent.type(screen.getByLabelText("Dirección"), " x");
  await waitFor(() => expect(ultimo().listo).toBe(false));
});
