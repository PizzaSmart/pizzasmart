/** Modo demostración: simula la API de FastAPI en el navegador para trabajar sin backend.
 *  Se activa con VITE_MODO_DEMO=true. Reproduce los datos del mockup V4.
 *  NUNCA se usa en producción: `npm run build` con VITE_MODO_DEMO distinto de "true" lo deja inactivo. */
export const MODO_DEMO = import.meta.env.VITE_MODO_DEMO === "true";

const CLAVE_CUENTAS = "pizzasmart.demo.cuentas";
const CLAVE_PEDIDOS = "pizzasmart.demo.pedidos";
const img = (n) => `/img/pizza-${n}.jpg`;

const CATEGORIAS = [
  { id: 1, nombre: "Clásicas", descripcion: "Las recetas de siempre." },
  { id: 2, nombre: "Especiales", descripcion: "Recetas de la casa." },
  { id: 3, nombre: "Vegetarianas", descripcion: "Sin carne, con mucho sabor." },
  { id: 4, nombre: "Picantes", descripcion: "Para quienes piden más fuego." },
  { id: 5, nombre: "Postres", descripcion: "Dulce final." },
];

const variantes = (id, base) => [
  { id: id * 10 + 1, nombre: "Personal", precio_adicional: -10000, precio_total: base - 10000 },
  { id: id * 10 + 2, nombre: "Mediana", precio_adicional: 0, precio_total: base },
  { id: id * 10 + 3, nombre: "Familiar", precio_adicional: 16000, precio_total: base + 16000 },
];
const ing = (...n) => n.map((nombre, i) => ({ id: i + 1, nombre, es_vegetariano: null, calorias_aprox: null }));

/** Los precios viven en memoria para poder simular un cambio de precio (T2-08). */
const PRODUCTOS = [
  { id: 1, categoria_id: 2, nombre: "Pamplona", descripcion: "Chorizo pamplonica, mozzarella y pimiento del piquillo sobre salsa de tomate artesanal.", precio_base: 38900, imagen_url: img(1), ingredientes: ing("Chorizo pamplonica", "Mozzarella", "Pimiento del piquillo", "Salsa de tomate") },
  { id: 2, categoria_id: 2, nombre: "Navarra", descripcion: "Jamón serrano, espárragos, rúcula fresca y parmesano.", precio_base: 42900, imagen_url: img(2), ingredientes: ing("Jamón serrano", "Espárragos", "Rúcula", "Parmesano", "Mozzarella"), disponible: false },
  { id: 3, categoria_id: 3, nombre: "Vegetariana", descripcion: "Champiñones, pimentón, cebolla morada y aceitunas.", precio_base: 36900, imagen_url: img(3), ingredientes: ing("Champiñones", "Pimentón", "Cebolla morada", "Aceitunas", "Mozzarella") },
  { id: 4, categoria_id: 1, nombre: "Margarita", descripcion: "Tomate San Marzano, fior di latte y albahaca fresca.", precio_base: 32900, imagen_url: img(4), ingredientes: ing("Tomate San Marzano", "Fior di latte", "Albahaca") },
  { id: 5, categoria_id: 4, nombre: "Diablo", descripcion: "Salami picante, jalapeño, mozzarella y miel picante.", precio_base: 40900, imagen_url: img(5), ingredientes: ing("Salami picante", "Jalapeño", "Mozzarella", "Miel picante") },
  { id: 6, categoria_id: 1, nombre: "Cuatro quesos", descripcion: "Mozzarella, gorgonzola, parmesano y provolone.", precio_base: 41900, imagen_url: img(6), ingredientes: ing("Mozzarella", "Gorgonzola", "Parmesano", "Provolone") },
];

const CUENTAS_BASE = [
  { id: 1, rol: "CLIENTE", email: "cliente@pizzasmart.co", password: "Cliente123*", nombre: "Camila Rojas" },
  { id: 2, rol: "EMPLEADO", email: "empleado@pizzasmart.co", password: "Empleado123*", nombre: "Carlos Ibarra" },
  { id: 3, rol: "ADMIN", email: "admin@pizzasmart.co", password: "Admin123*", nombre: "Andrea Mora" },
];
/** Cuentas que el formulario de login ofrece como «Acceso de demostración». */
export const CUENTAS_DEMO = CUENTAS_BASE;

const leer = (clave, defecto) => { try { return JSON.parse(localStorage.getItem(clave)) ?? defecto; } catch { return defecto; } };
const guardar = (clave, v) => { try { localStorage.setItem(clave, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

const conVariantes = (p) => ({ ...p, variantes: variantes(p.id, p.precio_base) });
const resumen = (p) => {
  const v = variantes(p.id, p.precio_base);
  return { id: p.id, nombre: p.nombre, descripcion: p.descripcion, precio_base: p.precio_base,
    precio_desde: Math.min(...v.map((x) => x.precio_total)), imagen_url: p.imagen_url,
    categoria_id: p.categoria_id, disponible: p.disponible !== false };
};

function base64url(obj) { return btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function crearToken(u, minutos = 60) {
  const exp = Math.floor(Date.now() / 1000) + minutos * 60;
  return `${base64url({ alg: "none" })}.${base64url({ sub: String(u.id), rol: u.rol, exp })}.demo`;
}
const sesionDe = (u) => ({ access_token: crearToken(u), token_type: "bearer",
  usuario: { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol } });

const falla = (status, codigo, mensaje, detalles = []) => ({ ok: false, status, json: async () => ({ error: { codigo, mensaje, detalles } }) });
const ok = (cuerpo, status = 200) => ({ ok: true, status, json: async () => cuerpo });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function usuarioDelToken(init) {
  const t = (init.headers?.Authorization ?? "").replace("Bearer ", "");
  try {
    const p = JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (p.exp * 1000 < Date.now()) return null;
    return [...CUENTAS_BASE, ...leer(CLAVE_CUENTAS, [])].find((u) => String(u.id) === p.sub) ?? null;
  } catch { return null; }
}

/** Pedidos semilla del mockup para la cuenta de cliente. */
export const PEDIDOS_SEMILLA = [
  { id: 1050, estado: "PENDIENTE", total: 76800, creado_en: "2026-11-12T14:36:00", items: [{ producto_id: 1, variante_id: 12, nombre: "Pamplona", variante: "Mediana", cantidad: 1, precio_unitario_historico: 38900 }, { producto_id: 4, variante_id: 42, nombre: "Margarita", variante: "Mediana", cantidad: 1, precio_unitario_historico: 32900 }] },
  { id: 1044, estado: "ENTREGADO", total: 46900, creado_en: "2026-11-10T20:10:00", items: [{ producto_id: 6, variante_id: 62, nombre: "Cuatro quesos", variante: "Mediana", cantidad: 1, precio_unitario_historico: 41900 }] },
];


const CLAVE_ESTADOS = "pizzasmart.demo.estados";
const CLAVE_ADMIN = "pizzasmart.demo.catalogoAdmin";
const NOMBRES_DEMO = ["Camila Rojas", "Julián Pérez", "Mariana Soto", "Andrés Gil", "Laura Díaz"];

/** Pedidos del local en demo: los semilla + los que hizo el cliente en este navegador + 3 de apoyo. */
function pedidosDelLocal() {
  const apoyo = [
    { id: 1046, codigo: "PS-1046", estado: "ENTREGADO", total: 53400, creado_en: new Date(Date.now() - 86400000).toISOString(), nombre_cliente: NOMBRES_DEMO[3], tipo_entrega: "DOMICILIO", costo_envio: 7500, descuento: 0, items: [{ nombre: "Diablo", variante: "Mediana", cantidad: 1, precio_unitario_historico: 40900 }] },
    { id: 1051, codigo: "PS-1051", estado: "PENDIENTE", total: 41900, creado_en: new Date(Date.now() - 6 * 60000).toISOString(), nombre_cliente: NOMBRES_DEMO[2], tipo_entrega: "RECOGER", costo_envio: 0, descuento: 0, items: [{ nombre: "Cuatro quesos", variante: "Mediana", cantidad: 1, precio_unitario_historico: 41900 }] },
    { id: 1052, codigo: "PS-1052", estado: "EN_PREPARACION", total: 90300, creado_en: new Date(Date.now() - 22 * 60000).toISOString(), nombre_cliente: NOMBRES_DEMO[1], tipo_entrega: "DOMICILIO", costo_envio: 5000, descuento: 0, items: [{ nombre: "Pamplona", variante: "Mediana", cantidad: 1, precio_unitario_historico: 38900 }, { nombre: "Navarra", variante: "Mediana", cantidad: 1, precio_unitario_historico: 42900 }] },
  ];
  const estados = leer(CLAVE_ESTADOS, {});
  const propios = [...PEDIDOS_SEMILLA, ...leer(CLAVE_PEDIDOS, [])].map((p) => ({ codigo: `PS-${p.id}`, nombre_cliente: NOMBRES_DEMO[0], tipo_entrega: "RECOGER", costo_envio: 0, descuento: 0, ...p }));
  return [...apoyo, ...propios].map((p) => ({ ...p, estado: estados[p.id] ?? p.estado, actualizado_en: p.actualizado_en ?? p.creado_en }));
}
const resumenPedido = (p) => ({ id: p.id, codigo: p.codigo, estado: p.estado, nombre_cliente: p.nombre_cliente, creado_en: p.creado_en,
  actualizado_en: p.actualizado_en, tipo_entrega: p.tipo_entrega, total: p.total, unidades: p.items.reduce((s, i) => s + i.cantidad, 0) });

/** Ventas de demostración: histórico fijo + unidades de los pedidos ENTREGADOS de este navegador. */
const HISTORICO_DEMO = { Margarita: 58, Pamplona: 44, "Cuatro quesos": 37, Diablo: 29, Vegetariana: 21, Navarra: 12 };
function masVendidasDemo(limite) {
  const unidades = {};
  for (const p of pedidosDelLocal().filter((x) => x.estado === "ENTREGADO")) for (const i of p.items) unidades[i.nombre] = (unidades[i.nombre] ?? 0) + i.cantidad;
  const hayVentas = Object.keys(unidades).length > 0;
  const base = hayVentas ? unidades : Object.fromEntries(Object.entries(HISTORICO_DEMO));
  const items = Object.entries(base).map(([nombre, u]) => {
    const prod = PRODUCTOS.find((x) => x.nombre === nombre);
    return { producto_id: prod?.id ?? null, nombre, imagen_url: prod?.imagen_url ?? null, categoria: null, etiqueta: hayVentas ? "Más entregada" : "Destacado de la casa",
      unidades_entregadas: hayVentas ? u : null, precio_desde: prod?.precio_base ?? 0, variante_id: null, variante: "Personal" };
  }).sort((a, b) => (b.unidades_entregadas ?? 0) - (a.unidades_entregadas ?? 0)).slice(0, limite).map((i, k) => ({ puesto: hayVentas ? k + 1 : null, ...i }));
  return hayVentas
    ? { tipo: "MAS_VENDIDAS", mensaje: "Las pizzas más entregadas.", aviso: null, items }
    : { tipo: "DESTACADAS", mensaje: "Estas son las pizzas destacadas de la casa.", aviso: "Todavía no hay pedidos entregados, así que no se afirma popularidad.", items };
}

/** Catálogo administrativo en demo (T3-09 propuesto): lista editable guardada en localStorage. */
function catalogoAdmin() {
  const guardado = leer(CLAVE_ADMIN, null);
  if (guardado) return guardado;
  return PRODUCTOS.map((p) => ({ ...conVariantes(p), activo: true, disponible: p.disponible !== false, tiene_pedidos: true,
    variantes: variantes(p.id, p.precio_base).map((v) => ({ ...v, activo: true, diametro_cm: { Personal: 25, Mediana: 33, Familiar: 40 }[v.nombre] })) }));
}
function demoAdminCatalogo(metodo, camino, cuerpo) {
  const lista = catalogoAdmin();
  const persistir = () => guardar(CLAVE_ADMIN, lista);
  const validar = (c) => {
    const d = [];
    if (!String(c?.nombre ?? "").trim()) d.push({ campo: "nombre", mensaje: "El nombre es obligatorio." });
    if (!c?.variantes?.length) d.push({ campo: "variantes", mensaje: "Agrega al menos una variante." });
    return d;
  };
  const construir = (id, c, previo) => {
    const vs = c.variantes.map((v, i) => ({ id: v.id ?? id * 10 + 50 + i, nombre: v.nombre, diametro_cm: v.diametro_cm, precio_adicional: v.precio_adicional,
      precio_total: c.precio_base + v.precio_adicional, activo: v.activo !== false }));
    return { id, categoria_id: c.categoria_id, nombre: c.nombre, descripcion: c.descripcion, imagen_url: c.imagen_url, precio_base: c.precio_base,
      ingredientes: ing(...(c.ingredientes ?? [])), disponible: c.disponible, activo: previo?.activo ?? true, tiene_pedidos: previo?.tiene_pedidos ?? false, variantes: vs };
  };
  if (metodo === "GET" && camino === "/admin/productos") return ok(lista);
  if (metodo === "POST" && camino === "/admin/productos") {
    const d = validar(cuerpo);
    if (d.length) return falla(422, "DATOS_INVALIDOS", "Revisa los datos del producto.", d);
    if (lista.some((p) => p.nombre.toLowerCase() === cuerpo.nombre.trim().toLowerCase())) return falla(409, "CONFLICTO", "Ya existe un producto con ese nombre.", [{ campo: "nombre", mensaje: "Ya existe un producto con ese nombre." }]);
    const nuevo = construir(Math.max(0, ...lista.map((p) => p.id)) + 1, cuerpo);
    lista.push(nuevo); persistir();
    return ok(nuevo, 201);
  }
  const m = camino.match(/^\/admin\/productos\/(\d+)(\/activo)?$/);
  const i = m ? lista.findIndex((p) => p.id === Number(m[1])) : -1;
  if (i < 0) return falla(404, "NO_ENCONTRADO", "El producto no existe.");
  if (metodo === "PUT" && !m[2]) {
    const d = validar(cuerpo);
    if (d.length) return falla(422, "DATOS_INVALIDOS", "Revisa los datos del producto.", d);
    lista[i] = construir(lista[i].id, cuerpo, lista[i]); persistir();
    return ok(lista[i]);
  }
  if (metodo === "PATCH" && !m[2]) { lista[i] = { ...lista[i], activo: Boolean(cuerpo?.activo) }; persistir(); return ok(lista[i]); }
  return falla(404, "NO_ENCONTRADO", "Ruta inexistente.");
}

let cambioDePrecioPendiente = false;
if (MODO_DEMO && typeof window !== "undefined") {
  /** En la consola del navegador: pizzasmartDemo.cambiarPrecio() -> el siguiente pago responde 409. */
  window.pizzasmartDemo = { cambiarPrecio: () => { cambioDePrecioPendiente = true; return "El próximo pago responderá 409 (precio cambiado)."; } };
}

export async function demoFetch(ruta, init = {}) {
  await esperar(250);
  const metodo = (init.method ?? "GET").toUpperCase();
  const cuerpo = init.body ? JSON.parse(init.body) : null;
  const [camino] = ruta.split("?");

  if (metodo === "GET") {
    if (camino === "/categorias") return ok(CATEGORIAS);
    if (camino === "/productos") return ok(PRODUCTOS.map(resumen));
    let m = camino.match(/^\/categorias\/(\d+)\/productos$/);
    if (m) {
      if (!CATEGORIAS.some((c) => c.id === Number(m[1]))) return falla(404, "NO_ENCONTRADO", "La categoría no existe.");
      return ok(PRODUCTOS.filter((p) => p.categoria_id === Number(m[1])).map(resumen));
    }
    m = camino.match(/^\/productos\/(\d+)$/);
    if (m) {
      const p = PRODUCTOS.find((x) => x.id === Number(m[1]));
      if (!p) return falla(404, "NO_ENCONTRADO", "El producto no existe.");
      const c = CATEGORIAS.find((x) => x.id === p.categoria_id);
      return ok({ ...conVariantes(p), categoria: { id: c.id, nombre: c.nombre } }); // agotado: 200 con disponible:false
    }
  }

  // ---- Cupones del carrito (T4-42): en modo demo solo existen estos dos ----
  let mc = metodo === "GET" && camino.match(/^\/cupones\/([^/]+)$/);
  if (mc) {
    const codigo = decodeURIComponent(mc[1]).toUpperCase();
    return ["PIZZA10", "PRIMERPEDIDO"].includes(codigo) ? ok({ codigo, porcentaje: 10 }) : falla(404, "NO_ENCONTRADO", "Ese cupón no existe o ya no está activo.");
  }

  // ---- Más vendidas (T4-08; backend T3-14, ruta pública) ----
  if (metodo === "GET" && camino === "/recomendaciones/mas-vendidas") {
    return ok(masVendidasDemo(Number(new URLSearchParams(ruta.split("?")[1] ?? "").get("limite")) || 5));
  }

  // ---- Cliente: sus pedidos (GET /pedidos/mis y detalle) ----
  if (metodo === "GET" && (camino === "/pedidos/mis" || /^\/pedidos\/\d+$/.test(camino))) {
    const u = usuarioDelToken(init);
    if (!u) return falla(401, "NO_AUTENTICADO", "Tu sesión venció. Inicia sesión de nuevo.");
    if (u.rol === "CLIENTE") {
      const propios = pedidosDelLocal().filter((p) => PEDIDOS_SEMILLA.some((s) => s.id === p.id) || leer(CLAVE_PEDIDOS, []).some((x) => x.id === p.id));
      if (camino === "/pedidos/mis") return ok(propios.map(resumenPedido));
      const ped = propios.find((p) => p.id === Number(camino.split("/")[2]));
      return ped ? ok(ped) : falla(404, "NO_ENCONTRADO", "El pedido no existe.");
    }
  }

  // ---- Personal: pedidos (T3-07) y catálogo admin (T3-05) ----
  if (camino === "/pedidos" && metodo === "GET" || /^\/pedidos\/\d+(\/estado)?$/.test(camino) || camino.startsWith("/admin/")) {
    const u = usuarioDelToken(init);
    if (!u) return falla(401, "NO_AUTENTICADO", "Tu sesión venció. Inicia sesión de nuevo.");
    if (camino.startsWith("/admin/")) {
      if (u.rol !== "ADMIN") return falla(403, "SIN_PERMISO", "Solo el administrador puede gestionar el catálogo.");
      return demoAdminCatalogo(metodo, camino, cuerpo);
    }
    if (u.rol === "CLIENTE") return falla(403, "SIN_PERMISO", "No tienes permiso para ver los pedidos del local.");
    const todos = pedidosDelLocal();
    if (metodo === "GET" && camino === "/pedidos") {
      const est = new URLSearchParams(ruta.split("?")[1] ?? "").get("estado");
      return ok(todos.filter((p) => !est || p.estado === est).map(resumenPedido));
    }
    const m = camino.match(/^\/pedidos\/(\d+)(\/estado)?$/);
    const ped = m && todos.find((p) => p.id === Number(m[1]));
    if (!ped) return falla(404, "NO_ENCONTRADO", "El pedido no existe.");
    if (metodo === "GET" && !m[2]) return ok(ped);
    if (metodo === "PATCH" && m[2]) {
      const orden = ["PENDIENTE", "EN_PREPARACION", "ENTREGADO"];
      if (!orden.includes(cuerpo?.estado)) return falla(422, "DATOS_INVALIDOS", "Estado no válido.", [{ campo: "estado", mensaje: "Usa PENDIENTE, EN_PREPARACION o ENTREGADO." }]);
      if (orden.indexOf(cuerpo.estado) !== orden.indexOf(ped.estado) + 1)
        return falla(409, "TRANSICION_INVALIDA", "No se puede pasar el pedido a ese estado.", [{ estado_actual: ped.estado, estado_siguiente: cuerpo.estado }]);
      ped.estado = cuerpo.estado;
      ped.actualizado_en = new Date().toISOString();
      guardar(CLAVE_ESTADOS, { ...leer(CLAVE_ESTADOS, {}), [ped.id]: ped.estado });
      return ok({ ...resumenPedido(ped) });
    }
  }

  if (metodo === "POST" && camino === "/auth/login") {
    const u = [...CUENTAS_BASE, ...leer(CLAVE_CUENTAS, [])].find((x) => x.email === String(cuerpo.email).trim().toLowerCase() && x.password === cuerpo.password);
    return u ? ok(sesionDe(u)) : falla(401, "CREDENCIALES_INVALIDAS", "El correo o la contraseña no coinciden. Revisa los datos e inténtalo de nuevo.");
  }
  if (metodo === "POST" && camino === "/auth/registro") {
    const email = String(cuerpo.email).trim().toLowerCase();
    const cuentas = leer(CLAVE_CUENTAS, []);
    if ([...CUENTAS_BASE, ...cuentas].some((u) => u.email === email)) return falla(409, "CONFLICTO", "Ya existe una cuenta con este correo. Inicia sesión.");
    const nueva = { id: 100 + cuentas.length, rol: "CLIENTE", email, password: cuerpo.password, nombre: cuerpo.nombre };
    guardar(CLAVE_CUENTAS, [...cuentas, nueva]);
    return ok(sesionDe(nueva), 201);
  }
  if (metodo === "PATCH" && (camino === "/auth/me/password" || camino === "/auth/me/email")) {
    const u = usuarioDelToken(init);
    if (!u) return falla(401, "NO_AUTENTICADO", "Tu sesión venció. Inicia sesión de nuevo.");
    if (CUENTAS_BASE.some((c) => c.id === u.id)) return falla(403, "SIN_PERMISO", "Las cuentas de demostración no se pueden modificar. Crea tu propia cuenta para probar esta opción.");
    if (cuerpo.password_actual !== u.password) return falla(422, "DATOS_INVALIDOS", "La contraseña actual no es correcta.", [{ campo: "password_actual", mensaje: "La contraseña actual no es correcta." }]);
    const cuentas = leer(CLAVE_CUENTAS, []);
    if (camino === "/auth/me/password") {
      if (String(cuerpo.password_nueva ?? "").length < 8) return falla(422, "DATOS_INVALIDOS", "La contraseña nueva debe tener al menos 8 caracteres.", [{ campo: "password_nueva", mensaje: "La contraseña nueva debe tener al menos 8 caracteres." }]);
      guardar(CLAVE_CUENTAS, cuentas.map((c) => (c.id === u.id ? { ...c, password: cuerpo.password_nueva } : c)));
      return ok({ mensaje: "Contraseña actualizada." });
    }
    const email = String(cuerpo.email_nuevo ?? "").trim().toLowerCase();
    if (!email.includes("@")) return falla(422, "DATOS_INVALIDOS", "Escribe un correo válido.", [{ campo: "email_nuevo", mensaje: "Escribe un correo válido." }]);
    if ([...CUENTAS_BASE, ...cuentas].some((c) => c.email === email)) return falla(409, "CONFLICTO", "Ya existe una cuenta con este correo.");
    guardar(CLAVE_CUENTAS, cuentas.map((c) => (c.id === u.id ? { ...c, email } : c)));
    return ok({ id: u.id, nombre: u.nombre, email, rol: u.rol });
  }
  if (metodo === "POST" && camino === "/pedidos") {
    const u = usuarioDelToken(init);
    if (!u) return falla(401, "NO_AUTENTICADO", "Tu sesión venció. Inicia sesión de nuevo.");
    if (u.rol !== "CLIENTE") return falla(403, "PROHIBIDO", "Solo los clientes pueden hacer pedidos.");
    if (!cuerpo.items?.length) return falla(422, "DATOS_INVALIDOS", "El pedido no tiene productos.", [{ campo: "items", mensaje: "Agrega al menos una pizza." }]);
    if (!String(cuerpo.nombre_cliente ?? "").trim()) return falla(422, "DATOS_INVALIDOS", "Faltan datos del pedido.", [{ campo: "nombre_cliente", mensaje: "El nombre es obligatorio." }]);
    if (cambioDePrecioPendiente) {
      cambioDePrecioPendiente = false;
      const p = PRODUCTOS.find((x) => x.id === cuerpo.items[0].producto_id);
      if (p) p.precio_base += 2000;
    }
    const TARIFAS = [5000, 7500, 11000, 15000];
    const recoger = cuerpo.tipo_entrega === "RECOGER";
    const envioReal = recoger ? 0 : [[3, 5000], [6, 7500], [10, 11000], [15, 15000]].find(([max]) => cuerpo.distancia_km <= max)?.[1] ?? 15000;
    if (!recoger && !TARIFAS.includes(cuerpo.costo_envio)) return falla(422, "DATOS_INVALIDOS", "El costo de envío no corresponde a una tarifa.", [{ campo: "costo_envio", mensaje: "Debe ser una tarifa vigente." }]);
    const detalle = [];
    const lineas = [];
    for (const it of cuerpo.items) {
      const p = PRODUCTOS.find((x) => x.id === it.producto_id);
      const v = p && variantes(p.id, p.precio_base).find((x) => x.id === it.variante_id);
      if (!p || p.disponible === false || !v) return falla(404, "PRODUCTO_NO_DISPONIBLE", "Una de las pizzas ya no está disponible.");
      if (it.cantidad < 1 || it.cantidad > 10) return falla(422, "DATOS_INVALIDOS", "Cantidad fuera de rango.", [{ campo: "cantidad", mensaje: "Entre 1 y 10 unidades por variante." }]);
      if (v.precio_total !== it.precio_unitario) detalle.push({ campo: "precio_unitario", variante_id: v.id, mensaje: `El precio de ${p.nombre} ${v.nombre} cambió.`, precio_anterior: it.precio_unitario, precio_actual: v.precio_total });
      lineas.push({ producto_id: p.id, variante_id: v.id, nombre: p.nombre, variante: v.nombre, cantidad: it.cantidad, precio_unitario_historico: v.precio_total });
    }
    if (detalle.length) return falla(409, "PRECIO_CAMBIADO", "Algunos precios cambiaron. Revisa tu pedido antes de pagar.", detalle);
    const pedidos = leer(CLAVE_PEDIDOS, []);
    const id = Math.max(1050, ...pedidos.map((x) => x.id)) + 1;
    const subtotal = lineas.reduce((s, l) => s + l.precio_unitario_historico * l.cantidad, 0);
    const descuento = ["PIZZA10", "PRIMERPEDIDO"].includes(String(cuerpo.cupon ?? "").toUpperCase()) ? Math.round(subtotal * 0.1) : 0;
    const total = subtotal - descuento + envioReal;
    const pedido = { id, codigo: `PS-${id}`, estado: "PENDIENTE", subtotal, descuento, total, costo_envio: envioReal, creado_en: new Date().toISOString(), nombre_cliente: cuerpo.nombre_cliente, items: lineas };
    guardar(CLAVE_PEDIDOS, [...pedidos, pedido]);
    return ok(pedido, 201);
  }
  return falla(404, "NO_ENCONTRADO", "Ruta inexistente.");
}
