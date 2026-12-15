import { beforeEach, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import RutaProtegida from "./RutaProtegida.jsx";

let sesion = {};
vi.mock("../context/AuthContext.jsx", () => ({ useAuth: () => sesion }));

const Ruta = () => { const { pathname } = useLocation(); return <p>Estás en {pathname}</p>; };
function ver(roles = ["ADMIN"]) {
  return render(
    <MemoryRouter initialEntries={["/zona"]}>
      <Routes>
        <Route path="/zona" element={<RutaProtegida roles={roles} titulo="entrar al panel"><p>Contenido del panel</p></RutaProtegida>} />
        <Route path="*" element={<Ruta />} />
      </Routes>
    </MemoryRouter>);
}
beforeEach(() => { sesion = { usuario: null, abrirLogin: vi.fn() }; });

test("sin sesión invita a iniciar sesión", async () => {
  ver();
  await userEvent.click(screen.getByRole("button", { name: "Iniciar sesión" }));
  expect(sesion.abrirLogin).toHaveBeenCalled();
});

test("con el rol correcto muestra el contenido", () => {
  sesion = { usuario: { rol: "ADMIN" }, abrirLogin: vi.fn() };
  ver();
  expect(screen.getByText("Contenido del panel")).toBeInTheDocument();
});

test("un cliente en el panel ve el 403 y puede ir a «Ver mis pedidos»", async () => {
  sesion = { usuario: { rol: "CLIENTE" }, abrirLogin: vi.fn() };
  ver(["EMPLEADO", "ADMIN"]);
  expect(screen.getByRole("alert")).toHaveTextContent("403");
  expect(screen.getByText(/No tienes permiso para ver esta página/)).toBeInTheDocument();
  expect(screen.getByText(/\(cliente\)/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Ver mis pedidos" }));
  expect(screen.getByText("Estás en /pedidos")).toBeInTheDocument();
});

test("un empleado en una ruta de cliente ve el 403 y puede ir al panel", async () => {
  sesion = { usuario: { rol: "EMPLEADO" }, abrirLogin: vi.fn() };
  ver(["CLIENTE"]);
  expect(screen.getByText(/\(empleado\)/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Ir al panel" }));
  expect(screen.getByText("Estás en /panel")).toBeInTheDocument();
});

test("el 403 siempre ofrece volver al inicio", async () => {
  sesion = { usuario: { rol: "CLIENTE" }, abrirLogin: vi.fn() };
  ver(["ADMIN"]);
  await userEvent.click(screen.getByRole("button", { name: "Volver al inicio" }));
  expect(screen.getByText("Estás en /")).toBeInTheDocument();
});
