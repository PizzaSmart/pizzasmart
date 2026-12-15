import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Menu from "./Menu.jsx";

const CATEGORIAS = [{ id: 1, nombre: "Clásicas", descripcion: null }, { id: 4, nombre: "Sin gluten", descripcion: null }];
const PIZZA = { id: 1, nombre: "Pamplona", descripcion: "Chorizo", precio_base: 38900, precio_desde: 28900, imagen_url: null, categoria_id: 1 };

function simularApi(rutas) {
  globalThis.fetch = vi.fn(async (url) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, "");
    const r = rutas[ruta];
    if (r === "red") throw new TypeError("fail");
    return { ok: r !== undefined, status: r === undefined ? 404 : 200, json: async () => r ?? { error: { mensaje: "no" } } };
  });
}
const abrir = () => render(<MemoryRouter><Menu /></MemoryRouter>);

afterEach(() => vi.restoreAllMocks());

test("agrupa por categoría y muestra el precio «Desde»", async () => {
  simularApi({ "/categorias": CATEGORIAS, "/productos": [PIZZA] });
  abrir();
  expect(await screen.findByText("Pamplona")).toBeInTheDocument();
  expect(screen.getByText("Desde $ 28.900")).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 3, name: /Clásicas/ })).toBeInTheDocument();
});

test("sin precio_desde usa el precio base", async () => {
  simularApi({ "/categorias": CATEGORIAS, "/productos": [{ ...PIZZA, precio_desde: undefined }] });
  abrir();
  expect(await screen.findByText("Desde $ 38.900")).toBeInTheDocument();
});

test("catálogo vacío", async () => {
  simularApi({ "/categorias": [], "/productos": [] });
  abrir();
  expect(await screen.findByText("Aún no hay pizzas disponibles")).toBeInTheDocument();
});

test("error de red con botón para reintentar", async () => {
  simularApi({ "/categorias": "red", "/productos": "red" });
  abrir();
  expect(await screen.findByText("No pudimos cargar las pizzas")).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: /Reintentar/ }).length).toBeGreaterThan(0);
});

test("categoría vacía ofrece «Ver todas las categorías»", async () => {
  simularApi({ "/categorias": CATEGORIAS, "/productos": [PIZZA], "/categorias/4/productos": [] });
  abrir();
  await screen.findByText("Pamplona");
  await userEvent.click(screen.getByRole("button", { name: "Sin gluten" }));
  expect(await screen.findByText(/Aún no hay productos en Sin gluten/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Ver todas las categorías" }));
  await waitFor(() => expect(screen.getByText("Pamplona")).toBeInTheDocument());
});

test("los filtros de categoría indican cuál está activo (aria-pressed)", async () => {
  const { render: r, screen: s } = await import("@testing-library/react");
  const { MemoryRouter } = await import("react-router-dom");
  globalThis.fetch = vi.fn(async (url) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, "");
    const datos = ruta.startsWith("/categorias") ? [{ id: 1, nombre: "Clásicas" }] : [];
    return { ok: true, status: 200, json: async () => datos };
  });
  r(<MemoryRouter><Menu /></MemoryRouter>);
  expect(await s.findByRole("button", { name: "Todas" })).toHaveAttribute("aria-pressed", "true");
  expect(await s.findByRole("button", { name: "Clásicas" })).toHaveAttribute("aria-pressed", "false");
});
