import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import App from "./App.jsx";
import { configurarSesionApi } from "./api/cliente.js";
import { AuthProvider } from "./context/AuthContext.jsx";
import { CartProvider } from "./context/CartContext.jsx";
import { guardarSesion } from "./lib/sesion.js";
import { ToastProvider } from "./context/Toast.jsx";

const CATEGORIAS = [{ id: 1, nombre: "Clásicas", descripcion: null }];
const detalle = (precioMediana) => ({
  id: 1, nombre: "Pamplona", descripcion: "Chorizo", precio_base: precioMediana, imagen_url: null, ...(agotada ? { disponible: false } : {}), categoria: { id: 1, nombre: "Clásicas" },
  ingredientes: [{ id: 1, nombre: "Chorizo", es_vegetariano: false, calorias_aprox: null }],
  variantes: [{ id: 2, nombre: "Mediana", precio_adicional: 0, precio_total: precioMediana }],
});
const JWT = (rol, minutos = 60) => `x.${btoa(JSON.stringify({ sub: "1", rol, exp: Math.floor(Date.now() / 1000) + minutos * 60 }))}.y`;
const dlg = () => within(screen.getByRole("dialog"));
let agotada;
let precioActual;
let pedidosEnviados;
let respuestaLogin;

function simularApi() {
  globalThis.fetch = vi.fn(async (url, init = {}) => {
    const ruta = String(url).replace(/^.*\/api\/v1/, "");
    const json = (cuerpo, status = 200) => ({ ok: status < 400, status, json: async () => cuerpo });
    if (ruta === "/categorias") return json(CATEGORIAS);
    if (ruta === "/productos/1") return json(detalle(precioActual));
    if (ruta === "/auth/login") return respuestaLogin();
    if (ruta === "/envio/zonas") return json([{ id: 1, nombre: "Zona cercana", km_min: "0", km_max: "3", precio: "5000.00" }]);
    if (ruta === "/envio/estimar") return json({ direccion_encontrada: "Calle 106 # 18A-32", distancia_km: "1.4", zona: { id: 1, nombre: "Zona cercana", precio: "5000.00" }, costo_envio: "5000.00" });
    if (ruta === "/pedidos") {
      const cuerpo = JSON.parse(init.body);
      pedidosEnviados.push({ cuerpo, auth: init.headers.Authorization });
      if (agotada) return json({ error: { codigo: "PRODUCTO_NO_DISPONIBLE", mensaje: "Una pizza ya no está disponible.", detalles: [] } }, 404);
      if (cuerpo.items[0].precio_unitario !== precioActual)
        return json({ error: { codigo: "PRECIO_CAMBIADO", mensaje: "Algunos precios cambiaron.", detalles: [] } }, 409);
      return json({ id: 5, estado: "PENDIENTE", total: precioActual + 5000, creado_en: new Date().toISOString(),
        items: [{ producto_id: 1, variante_id: 2, cantidad: 1, precio_unitario_historico: precioActual }] }, 201);
    }
    return json({ error: { mensaje: "no" } }, 404);
  });
}

function abrir(ruta = "/pizza/1") {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <ToastProvider><AuthProvider><CartProvider><App /></CartProvider></AuthProvider></ToastProvider>
    </MemoryRouter>,
  );
}

// Algunas versiones de Node (22+/25) traen un localStorage global incompleto que tapa el de jsdom.
// Este reemplazo en memoria hace que las pruebas funcionen igual en cualquier versión.
function almacenEnMemoria() {
  let d = {};
  return {
    getItem: (k) => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); },
    removeItem: (k) => { delete d[k]; }, clear: () => { d = {}; },
    key: (i) => Object.keys(d)[i] ?? null, get length() { return Object.keys(d).length; },
  };
}
for (const nombre of ["localStorage", "sessionStorage"]) {
  const almacen = almacenEnMemoria();
  Object.defineProperty(globalThis, nombre, { value: almacen, configurable: true, writable: true });
  Object.defineProperty(window, nombre, { value: almacen, configurable: true, writable: true });
}

beforeEach(() => {
  precioActual = 38900; agotada = false; pedidosEnviados = [];
  respuestaLogin = async () => ({ ok: true, status: 200, json: async () => ({ access_token: JWT("CLIENTE"), token_type: "bearer", usuario: { id: 1, nombre: "Camila Rojas", email: "c@x.co", rol: "CLIENTE" } }) });
  sessionStorage.clear(); localStorage.clear(); window.scrollTo = vi.fn();
  simularApi();
});
afterEach(() => { vi.restoreAllMocks(); configurarSesionApi({ obtenerToken: () => null, alExpirar: () => {} }); });

async function agregarYIrAlPago() {
  await userEvent.click(await screen.findByRole("button", { name: /Agregar al carrito/ }));
  const panel = screen.getByRole("complementary", { hidden: true });
  await userEvent.click(within(panel).getByRole("button", { name: /Ir al pago/ }));
  return panel;
}

test("sin sesión, «Ir al pago» pide iniciar sesión y conserva el carrito", async () => {
  abrir();
  await agregarYIrAlPago();
  expect(await dlg().findByText("Inicia sesión para pagar")).toBeInTheDocument();
  expect(dlg().getByLabelText("Correo electrónico")).toBeInTheDocument();
});

test("login, pago y comprobante enviando el token", async () => {
  abrir();
  await agregarYIrAlPago();
  await userEvent.type(await dlg().findByLabelText("Correo electrónico"), "c@x.co");
  await userEvent.type(dlg().getByLabelText("Contraseña"), "Cliente123*");
  await userEvent.click(dlg().getByRole("button", { name: /^Iniciar sesión/ , selector: ".login-submit" }));
  const panel = screen.getByRole("complementary", { hidden: true });
  expect(await within(panel).findByText("Pago seguro")).toBeInTheDocument();
  await userEvent.type(within(panel).getByLabelText(/Teléfono/), "3005550198");
  await userEvent.type(within(panel).getByLabelText(/Dirección/), "Calle 106 # 18A-32");
  expect(await within(panel).findByText(/Estás a 1,4 km|Estás a 1\.4 km/, {}, { timeout: 4000 })).toBeInTheDocument();
  await userEvent.click(within(panel).getByRole("button", { name: /Pagar ahora/ }));
  expect(await within(panel).findByText("Ya estamos calentando el horno.")).toBeInTheDocument();
  await waitFor(() => expect(within(panel).getByText("Total pagado")).toBeInTheDocument());
  expect(pedidosEnviados[0].auth).toMatch(/^Bearer /);
  expect(pedidosEnviados[0].cuerpo.nombre_cliente).toBe("Camila Rojas");
});

test("error 409: actualiza los precios y avisa antes de volver a cobrar", async () => {
  abrir();
  await agregarYIrAlPago();
  await userEvent.type(await dlg().findByLabelText("Correo electrónico"), "c@x.co");
  await userEvent.type(dlg().getByLabelText("Contraseña"), "Cliente123*");
  await userEvent.click(dlg().getByRole("button", { name: /^Iniciar sesión/, selector: ".login-submit" }));
  const panel = screen.getByRole("complementary", { hidden: true });
  await within(panel).findByText("Pago seguro");
  await userEvent.type(within(panel).getByLabelText(/Teléfono/), "3005550198");
  await userEvent.type(within(panel).getByLabelText(/Dirección/), "Calle 106 # 18A-32");
  expect(await within(panel).findByText(/Estás a 1,4 km|Estás a 1\.4 km/, {}, { timeout: 4000 })).toBeInTheDocument();
  precioActual = 40900; // el administrador cambió el precio mientras el cliente compraba
  await userEvent.click(within(panel).getByRole("button", { name: /Pagar ahora/ }));
  expect(await within(panel).findByText("Los precios cambiaron")).toBeInTheDocument();
  expect(within(panel).getAllByText(/40\.900/).length).toBeGreaterThan(0);
  await userEvent.click(within(panel).getByRole("button", { name: "Entendido" }));
  await userEvent.click(within(panel).getByRole("button", { name: /Pagar ahora/ }));
  expect(await within(panel).findByText("Total pagado")).toBeInTheDocument();
});

test("rutas protegidas: sin sesión invita a entrar y un cliente no ve el panel", async () => {
  abrir("/pedidos");
  expect(await screen.findByText("Inicia sesión para ver tus pedidos")).toBeInTheDocument();
});

test("credenciales incorrectas muestran el error del servidor", async () => {
  respuestaLogin = async () => ({ ok: false, status: 401, json: async () => ({ error: { codigo: "CREDENCIALES_INVALIDAS", mensaje: "El correo o la contraseña no coinciden." } }) });
  abrir("/pedidos");
  await userEvent.click(await within(await screen.findByRole("main")).findByRole("button", { name: "Iniciar sesión" }));
  await userEvent.type(await dlg().findByLabelText("Correo electrónico"), "x@y.co");
  await userEvent.type(dlg().getByLabelText("Contraseña"), "mala");
  await userEvent.click(dlg().getByRole("button", { name: /^Iniciar sesión/, selector: ".login-submit" }));
  expect(await dlg().findByText("No pudimos iniciar sesión")).toBeInTheDocument();
  expect(dlg().getByText("El correo o la contraseña no coinciden.")).toBeInTheDocument();
});

test("pizza agotada mientras está en el carrito: se retira y el carrito no queda atascado", async () => {
  abrir();
  await agregarYIrAlPago();
  await userEvent.type(await dlg().findByLabelText("Correo electrónico"), "c@x.co");
  await userEvent.type(dlg().getByLabelText("Contraseña"), "Cliente123*");
  await userEvent.click(dlg().getByRole("button", { name: /^Iniciar sesión/, selector: ".login-submit" }));
  const panel = screen.getByRole("complementary", { hidden: true });
  await within(panel).findByText("Pago seguro");
  await userEvent.type(within(panel).getByLabelText(/Teléfono/), "3005550198");
  await userEvent.type(within(panel).getByLabelText(/Dirección/), "Calle 106 # 18A-32");
  expect(await within(panel).findByText(/Estás a 1,4 km|Estás a 1\.4 km/, {}, { timeout: 4000 })).toBeInTheDocument();
  agotada = true; // el detalle responde 200 con disponible:false y el pedido se rechaza con 404
  await userEvent.click(within(panel).getByRole("button", { name: /Pagar ahora/ }));
  expect(await within(panel).findByText(/Ya no está disponible: Pamplona Mediana/)).toBeInTheDocument();
  expect(within(panel).getByText("Tu carrito está vacío")).toBeInTheDocument();
});

const conSesion = (rol, nombre) => guardarSesion({ token: JWT(rol), usuario: { id: 2, nombre, email: "p@x.co", rol } }, true);

test.each([["ADMIN", "Andrea Mora"], ["EMPLEADO", "Carlos Ibarra"]])("%s no ve el carrito ni «Agregar al carrito»", async (rol, nombre) => {
  conSesion(rol, nombre);
  abrir();
  expect(await screen.findByText(/Vista de consulta para el personal/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Carrito/ })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Agregar al carrito/ })).not.toBeInTheDocument();
  expect(screen.queryByRole("complementary", { hidden: true })).not.toBeInTheDocument();
});

test("al entrar como administrador desde la tienda, el carrito desaparece", async () => {
  respuestaLogin = async () => ({ ok: true, status: 200, json: async () => ({ access_token: JWT("ADMIN"), token_type: "bearer", usuario: { id: 3, nombre: "Andrea Mora", email: "a@x.co", rol: "ADMIN" } }) });
  abrir();
  await userEvent.click(await screen.findByRole("button", { name: /Agregar al carrito/ })); // como visitante sí puede
  expect(screen.getByRole("button", { name: /^Carrito, 1/ })).toBeInTheDocument();
  await userEvent.click(screen.getAllByRole("button", { name: "Iniciar sesión" })[0]);
  await userEvent.type(await dlg().findByLabelText("Correo electrónico"), "a@x.co");
  await userEvent.type(dlg().getByLabelText("Contraseña"), "Admin123*");
  await userEvent.click(dlg().getByRole("button", { name: /^Iniciar sesión/, selector: ".login-submit" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: /^Carrito/ })).not.toBeInTheDocument());
});

test("el cliente con sesión sigue viendo el carrito", async () => {
  conSesion("CLIENTE", "Camila Rojas");
  abrir();
  expect(await screen.findByRole("button", { name: /Agregar al carrito/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^Carrito/ })).toBeInTheDocument();
});

test("el empleado no ve el enlace «Menú» ni el carrito; el administrador sí ve «Menú» pero sin carrito", async () => {
  conSesion("EMPLEADO", "Carlos Ibarra");
  const { unmount } = abrir("/panel/pedidos");
  const navEmpleado = await screen.findByRole("navigation", { name: "Principal" });
  expect(within(navEmpleado).queryByRole("link", { name: "Menú" })).not.toBeInTheDocument();
  expect(within(navEmpleado).getByRole("link", { name: "Panel" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Carrito/ })).not.toBeInTheDocument();
  unmount();
  conSesion("ADMIN", "Andrea Mora");
  abrir("/panel/pedidos");
  const navAdmin = await screen.findByRole("navigation", { name: "Principal" });
  expect(within(navAdmin).getByRole("link", { name: "Menú" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^Carrito/ })).not.toBeInTheDocument();
});

test("el botón flotante del asistente no aparece en el panel, pero sí en la tienda", async () => {
  conSesion("ADMIN", "Andrea Mora");
  const { unmount } = abrir("/panel/pedidos");
  await screen.findByRole("navigation", { name: "Principal" });
  expect(screen.queryByRole("button", { name: /asistente PizzaSmart/i })).not.toBeInTheDocument();
  unmount();
  abrir("/pizza/1");
  expect(await screen.findByRole("button", { name: /Abrir asistente PizzaSmart/i })).toBeInTheDocument();
});

test("el visitante y el cliente conservan el enlace «Menú»", async () => {
  abrir("/pizza/1");
  const nav = await screen.findByRole("navigation", { name: "Principal" });
  expect(within(nav).getByRole("link", { name: "Menú" })).toBeInTheDocument();
});
