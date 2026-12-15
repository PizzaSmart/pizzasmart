import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { obtenerProducto } from "../api/catalogo.js";
import { actualizarPrecios, agregar, cambiarCantidad, quitar, subtotal, totalUnidades } from "../lib/carrito.js";
import { useAuth } from "./AuthContext.jsx";
import { esPersonal } from "../lib/sesion.js";

const CartCtx = createContext(null);
export const useCart = () => useContext(CartCtx);

/** Carrito en memoria (T2-05) y estado del panel lateral: carrito -> pago -> pedido recibido. */
export function CartProvider({ children }) {
  const { esCliente, usuario, abrirLogin, modal } = useAuth();
  const [items, setItems] = useState([]);
  const [errorLimite, setErrorLimite] = useState(null);
  const [abierto, setAbierto] = useState(false);
  const [vista, setVista] = useState("carrito"); // "carrito" | "pago" | "exito"
  const [pedidoCreado, setPedidoCreado] = useState(null);
  const [cambiosPrecio, setCambiosPrecio] = useState(null); // T2-04/T2-08: aviso tras un 409
  const [pagoPendiente, setPagoPendiente] = useState(false);

  const agregarPizza = useCallback((producto, variante) => {
    const r = agregar(items, {
      productoId: producto.id, varianteId: variante.id, nombre: producto.nombre,
      tamano: variante.nombre, precio: Number(variante.precio_total), imagen: producto.imagen_url,
    });
    setItems(r.items); setErrorLimite(r.error);
    setCambiosPrecio(null); setVista("carrito"); setAbierto(true);
    return r.error === null;
  }, [items]);

  const cambiarCant = useCallback((clave, delta) => {
    const r = cambiarCantidad(items, clave, delta);
    setItems(r.items); setErrorLimite(r.error);
  }, [items]);

  const retirar = useCallback((clave) => { setErrorLimite(null); setItems((i) => quitar(i, clave)); }, []);
  const vaciar = useCallback(() => { setItems([]); setErrorLimite(null); setCambiosPrecio(null); }, []);

  const abrir = useCallback(() => { setVista((v) => (v === "pago" ? "carrito" : v)); setAbierto(true); }, []);
  const cerrar = useCallback(() => setAbierto(false), []);

  /** «Ir al pago»: solo un CLIENTE con sesión activa llega al formulario (HU-05). */
  const irAlPago = useCallback(() => {
    if (!esCliente) { setPagoPendiente(true); abrirLogin("required"); return; }
    setVista("pago");
  }, [esCliente, abrirLogin]);

  // Al iniciar sesión desde «Ir al pago», el cliente continúa directo al formulario.
  useEffect(() => {
    if (pagoPendiente && esCliente) { setPagoPendiente(false); setAbierto(true); setVista("pago"); }
    if (pagoPendiente && !esCliente && modal === null) setPagoPendiente(false);
  }, [pagoPendiente, esCliente, modal]);

  // El carrito es solo para clientes y visitantes: administrador y empleados gestionan la pizzería
  // desde el panel y no compran. Si alguien entra con uno de esos roles, el carrito se descarta.
  const usaCarrito = !usuario || !esPersonal(usuario.rol);
  useEffect(() => { if (!usaCarrito) { setItems([]); setAbierto(false); setVista("carrito"); setPedidoCreado(null); setCambiosPrecio(null); setPagoPendiente(false); } }, [usaCarrito]);

  // Si la sesión termina, el carrito y el pago se descartan (como en el mockup).
  useEffect(() => { if (!usuario) { setItems([]); setAbierto(false); setVista("carrito"); setPedidoCreado(null); setCambiosPrecio(null); } }, [usuario]);

  /** Tras un 409: vuelve a pedir cada pizza al catálogo, actualiza precios y reporta qué cambió. */
  const reconciliarPrecios = useCallback(async () => {
    const ids = [...new Set(items.map((i) => i.productoId))];
    const nuevos = {}; const retiradas = [];
    await Promise.all(ids.map(async (id) => {
      try {
        const p = await obtenerProducto(id);
        // El detalle responde 200 con disponible:false si la pizza se agotó: el backend rechazaría el pedido (404).
        if (p.disponible === false) { retiradas.push(id); return; }
        p.variantes.forEach((v) => { nuevos[`${p.id}-${v.id}`] = Number(v.precio_total); });
      } catch (e) { if (e.esNoEncontrado) retiradas.push(id); }
    }));
    const sinRetiradas = items.filter((i) => !retiradas.includes(i.productoId) && nuevos[i.clave] !== undefined);
    const quitadas = items.filter((i) => !sinRetiradas.includes(i));
    const r = actualizarPrecios(sinRetiradas, nuevos);
    setItems(r.items);
    const aviso = { cambios: r.cambios, quitadas: quitadas.map((i) => `${i.nombre} ${i.tamano}`) };
    setCambiosPrecio(aviso);
    return aviso;
  }, [items]);

  const confirmarPedido = useCallback((pedido) => { setPedidoCreado(pedido); setVista("exito"); setCambiosPrecio(null); }, []);
  const terminarPedido = useCallback(() => { setPedidoCreado(null); vaciar(); setAbierto(false); setVista("carrito"); }, [vaciar]);

  const valor = useMemo(() => ({
    usaCarrito,
    items, unidades: totalUnidades(items), subtotal: subtotal(items), errorLimite,
    abierto, vista, setVista, pedidoCreado, cambiosPrecio, setCambiosPrecio,
    agregarPizza, cambiarCant, retirar, vaciar, abrir, cerrar, irAlPago,
    reconciliarPrecios, confirmarPedido, terminarPedido,
  }), [usaCarrito, items, errorLimite, abierto, vista, pedidoCreado, cambiosPrecio, agregarPizza, cambiarCant, retirar, vaciar, abrir, cerrar, irAlPago, reconciliarPrecios, confirmarPedido, terminarPedido]);

  return <CartCtx.Provider value={valor}>{children}</CartCtx.Provider>;
}
