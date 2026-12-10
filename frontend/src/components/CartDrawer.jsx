import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { crearPedido } from "../api/pedidos.js";
import { validarCupon } from "../api/cupones.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import { armarPedido, normalizarPedido, validarCheckout } from "../lib/checkout.js";
import { costoEnvio, OPCIONES_DISTANCIA, zonaPorKm } from "../lib/envio.js";
import { precio } from "../lib/formato.js";
import { etiquetaPedido, guardarPedido } from "../lib/pedidosLocales.js";
import { Flecha, IconoCarrito } from "./Iconos.jsx";

const METODOS = ["Tarjeta", "PSE", "Nequi", "Daviplata", "Efectivo"];
const BANCOS = ["Bancolombia", "Davivienda", "Banco de Bogotá", "BBVA Colombia", "Banco de Occidente", "Banco AV Villas", "Banco Caja Social", "Scotiabank Colpatria", "Banco Popular", "Itaú Colombia", "Nequi", "Daviplata"];

/** Aviso de cambio de precio (T2-04): se muestra tras un 409 y deja claro qué cambió antes de volver a pagar. */
function AvisoPrecios({ aviso, onEntendido }) {
  const { cambios, quitadas } = aviso;
  return (
    <div className="inline-notice warning price-change" role="alert">
      <strong>{cambios.length > 0 ? "Los precios cambiaron" : "Tu pedido cambió"}</strong>
      <span>{cambios.length > 0 ? "Actualizamos tu pedido antes de cobrarte. Revisa el nuevo total y vuelve a confirmar." : "Actualizamos tu carrito antes de cobrarte."}</span>
      {cambios.length > 0 && (
        <ul>
          {cambios.map((c) => (
            <li key={c.clave}><span>{c.nombre} · {c.tamano}</span><b><s>{precio(c.antes)}</s> → {precio(c.ahora)}</b></li>
          ))}
        </ul>
      )}
      {quitadas.length > 0 && <span>Ya no está disponible: {quitadas.join(", ")}. Lo retiramos de tu carrito.</span>}
      <div className="notice-actions"><button type="button" className="notice-button" onClick={onEntendido}>Entendido</button></div>
    </div>
  );
}

export default function CartDrawer() {
  const { usuario } = useAuth();
  const c = useCart();
  const ir = useNavigate();
  const [cupon, setCupon] = useState("");
  const [estadoCupon, setEstadoCupon] = useState(null); // {tipo: "cargando" | "success" | "error", porcentaje?, mensaje?}
  const cuponRef = useRef("");
  cuponRef.current = cupon;
  const [tipo, setTipo] = useState("Domicilio");
  const [km, setKm] = useState(2);
  const [metodo, setMetodo] = useState("Tarjeta");
  const [form, setForm] = useState({ nombre: "", telefono: "", direccion: "", numeroTarjeta: "4242 4242 4242 4242", vencimiento: "12 / 28", cvv: "123", nombreTarjeta: "", banco: "", celularPago: "" });
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  // Datos de contacto: se rellenan con el nombre de la cuenta la primera vez que se abre el pago.
  useEffect(() => { if (usuario) setForm((f) => ({ ...f, nombre: f.nombre || usuario.nombre, nombreTarjeta: f.nombreTarjeta || usuario.nombre })); }, [usuario]);
  useEffect(() => { if (c.vista !== "pago") setError(null); }, [c.vista]);

  const cambiar = (campo) => (e) => { setForm((f) => ({ ...f, [campo]: e.target.value })); setError(null); };
  const zona = zonaPorKm(km);
  const envio = costoEnvio(tipo, km);
  const porcentaje = estadoCupon?.tipo === "success" ? estadoCupon.porcentaje : 0;
  const descuento = Math.round(c.subtotal * porcentaje / 100);
  const total = c.subtotal - descuento + envio;
  const esCliente = usuario?.rol === "CLIENTE";

  const cerrar = () => { c.cerrar(); if (c.vista === "exito") seguirPedido(false); };

  const seguirPedido = (navegar = true) => {
    const id = c.pedidoCreado?.id;
    c.terminarPedido(); setCupon(""); setEstadoCupon(null);
    if (navegar) ir(id ? `/pedidos/${id}` : "/pedidos");
  };

  const aplicarCupon = async () => {
    const codigo = cupon.trim().toUpperCase();
    if (!codigo) { setEstadoCupon({ tipo: "error", mensaje: "Escribe el código del cupón." }); return; }
    setEstadoCupon({ tipo: "cargando" });
    let resultado;
    try { resultado = { tipo: "success", porcentaje: await validarCupon(codigo, c.items) }; }
    catch (e) { resultado = { tipo: "error", mensaje: e.message }; }
    // Si mientras tanto escribió otro código, esta respuesta ya no aplica.
    if (cuponRef.current.trim().toUpperCase() === codigo) setEstadoCupon(resultado);
  };

  const pagar = async () => {
    const datos = { ...form, tipo, metodo };
    const errores = validarCheckout(datos);
    if (errores.length) { setError({ titulo: "Revisa tus datos", mensaje: errores[0] }); return; }
    setEnviando(true); setError(null);
    try {
      const resp = await crearPedido(armarPedido({ items: c.items, form: datos, costoEnvio: envio, total, km, cupon: porcentaje > 0 ? cupon.trim().toUpperCase() : null }));
      const pedido = normalizarPedido(resp, c.items, { costoEnvio: envio, form });
      guardarPedido(usuario.email, pedido);
      c.confirmarPedido(pedido);
    } catch (e) {
      if (e.esConflicto) {
        const aviso = await c.reconciliarPrecios();
        if (aviso.cambios.length === 0 && aviso.quitadas.length === 0) setError({ titulo: "No pudimos confirmar el pedido", mensaje: e.message });
      } else if (e.esNoAutenticado) { /* el cliente HTTP ya cerró la sesión y abrió el aviso «Sesión vencida» */ }
      else if (e.esProhibido) setError({ titulo: "No tienes permiso para pagar", mensaje: e.message });
      else if (e.esValidacion) {
        // El administrador pudo desactivar el cupón después de aplicarlo: se retira el descuento y se avisa.
        if (e.detalles?.some((d) => d.campo === "cupon")) setEstadoCupon({ tipo: "error", mensaje: e.message });
        setError({ titulo: "Revisa tu pedido", mensaje: e.detalles?.map((d) => d.mensaje).join(" ") || e.message });
      }
      else if (e.esNoEncontrado) { setError({ titulo: "Una pizza ya no está disponible", mensaje: e.message }); await c.reconciliarPrecios(); }
      else setError({ titulo: "No pudimos enviar tu pedido", mensaje: `${e.message} Tu carrito sigue guardado.` });
    } finally { setEnviando(false); }
  };

  // Si el servidor avisa de un cambio de precio, subimos el panel para que el aviso se vea aunque el cliente estuviera abajo.
  const panelRef = useRef(null);
  useEffect(() => { if (c.cambiosPrecio && panelRef.current) panelRef.current.scrollTo?.({ top: 0, behavior: "smooth" }); }, [c.cambiosPrecio]);

  // Si tras reconciliar el carrito quedó vacío, volvemos a la vista del carrito.
  useEffect(() => { if (c.vista === "pago" && c.items.length === 0) c.setVista("carrito"); }, [c.items.length, c.vista]); // eslint-disable-line react-hooks/exhaustive-deps

  const titulo = c.vista === "exito" ? "¡Pedido recibido!" : c.vista === "pago" ? "Pago seguro" : `${c.unidades} ${c.unidades === 1 ? "pizza" : "pizzas"}`;
  const etiqueta = c.vista === "pago" ? "PAGO" : "TU PEDIDO";

  return (
    <>
      <div className={c.abierto ? "drawer-overlay visible" : "drawer-overlay"} onClick={cerrar} />
      <aside ref={panelRef} className={c.abierto ? "cart-drawer open" : "cart-drawer"} aria-label="Tu pedido" aria-hidden={!c.abierto}>
        <div className="drawer-head">
          <div><p className="eyebrow">{etiqueta}</p><h2>{titulo}</h2></div>
          <button className="close-button" onClick={cerrar} aria-label="Cerrar">×</button>
        </div>

        {c.vista === "exito" && c.pedidoCreado ? (
          <div className="success-state">
            <span>PS</span>
            <h3>Ya estamos calentando el horno.</h3>
            <p>Pedido <strong>#{etiquetaPedido(c.pedidoCreado)}</strong> confirmado en estado Pendiente. Puedes seguirlo en tiempo real.</p>
            <ul className="receipt" aria-label="Comprobante del pedido">
              {c.pedidoCreado.items.map((l) => (
                <li key={`${l.producto_id}-${l.variante_id}`}><span>{l.cantidad} × {l.nombre} <small>{l.variante}</small></span><b>{precio(l.precio_unitario_historico * l.cantidad)}</b></li>
              ))}
              {c.pedidoCreado.descuento > 0 && <li><span>Descuento</span><b>− {precio(c.pedidoCreado.descuento)}</b></li>}
              <li><span>Envío</span><b>{c.pedidoCreado.costo_envio ? precio(c.pedidoCreado.costo_envio) : "Gratis"}</b></li>
              <li className="receipt-total"><span>Total pagado</span><b>{precio(c.pedidoCreado.total)}</b></li>
            </ul>
            <button className="button button-primary" onClick={() => seguirPedido(true)}>Seguir pedido <Flecha /></button>
          </div>
        ) : c.vista === "pago" ? (
          <div className="checkout-view">
            <button className="checkout-back" onClick={() => c.setVista("carrito")}>← Volver al carrito</button>
            <div className="checkout-progress"><span className="done">1</span><i /><span className="active">2</span><i /><span>3</span></div>
            {c.cambiosPrecio && <AvisoPrecios aviso={c.cambiosPrecio} onEntendido={() => c.setCambiosPrecio(null)} />}
            <section>
              <span className="checkout-step">01 · ENTREGA</span>
              <h3>¿Cómo lo recibes?</h3>
              <div className="delivery-options">
                <button className={tipo === "Domicilio" ? "active" : ""} onClick={() => setTipo("Domicilio")}><strong>Domicilio</strong><small>Tarifa según distancia</small></button>
                <button className={tipo === "Recoger" ? "active" : ""} onClick={() => setTipo("Recoger")}><strong>Recoger</strong><small>Sin costo de envío</small></button>
              </div>
              <div className="checkout-fields">
                <label className="field-full">Nombre de quien recibe *<input value={form.nombre} onChange={cambiar("nombre")} autoComplete="name" maxLength={100} required /></label>
                <label>Dirección<input value={form.direccion} onChange={cambiar("direccion")} autoComplete="street-address" placeholder={tipo === "Recoger" ? "No aplica" : "Calle 106 # 18A–32"} disabled={tipo === "Recoger"} /></label>
                <label>Teléfono<input value={form.telefono} onChange={cambiar("telefono")} autoComplete="tel" inputMode="tel" placeholder="300 555 0198" /></label>
              </div>
              {tipo === "Domicilio" && (
                <div className="distance-calculator">
                  <label>Distancia estimada desde el local
                    <select value={km} onChange={(e) => setKm(Number(e.target.value))}>
                      {OPCIONES_DISTANCIA.map((o) => <option key={o.km} value={o.km}>{o.etiqueta}</option>)}
                    </select>
                  </label>
                  <div><span>{zona.nombre}</span><strong>{precio(envio)}</strong></div>
                </div>
              )}
            </section>
            <section>
              <span className="checkout-step">02 · PAGO SEGURO</span>
              <h3>Método de pago</h3>
              <div className="payment-methods">
                {METODOS.map((m) => <button key={m} className={metodo === m ? "active" : ""} onClick={() => { setMetodo(m); setError(null); }}>{m}</button>)}
              </div>
              {metodo === "Tarjeta" && (
                <div className="card-form">
                  <label>Número de tarjeta<input value={form.numeroTarjeta} onChange={cambiar("numeroTarjeta")} inputMode="numeric" autoComplete="cc-number" /></label>
                  <div>
                    <label>Vencimiento<input value={form.vencimiento} onChange={cambiar("vencimiento")} autoComplete="cc-exp" /></label>
                    <label>CVV<input type="password" value={form.cvv} onChange={cambiar("cvv")} inputMode="numeric" autoComplete="cc-csc" maxLength={4} /></label>
                  </div>
                  <label>Nombre en la tarjeta<input value={form.nombreTarjeta} onChange={cambiar("nombreTarjeta")} autoComplete="cc-name" /></label>
                </div>
              )}
              {metodo === "PSE" && (
                <div className="alternate-payment">
                  <strong>Pago por PSE</strong><p>Selecciona tu entidad para autorizar el pago en la pasarela segura.</p>
                  <select value={form.banco} onChange={cambiar("banco")} aria-label="Banco">
                    <option value="" disabled>Selecciona tu banco</option>
                    {BANCOS.map((b) => <option key={b}>{b}</option>)}
                  </select>
                </div>
              )}
              {(metodo === "Nequi" || metodo === "Daviplata") && (
                <div className="alternate-payment">
                  <strong>Pagar con {metodo}</strong><p>Recibirás una notificación en la app para aprobar el pago.</p>
                  <input type="tel" value={form.celularPago} onChange={cambiar("celularPago")} placeholder="300 555 0198" aria-label="Número de celular" />
                </div>
              )}
              {metodo === "Efectivo" && (
                <div className="alternate-payment"><strong>Pago en efectivo</strong><p>Ten preparado el valor exacto o indica con cuánto vas a pagar.</p><input placeholder="Voy a pagar con..." /></div>
              )}
            </section>
            {error && <div className="inline-notice error" role="alert"><strong>{error.titulo}</strong><span>{error.mensaje}</span></div>}
            <div className="payment-summary">
              <div className="gateway-badge"><span>PS</span><div><strong>PizzaSmart Pay</strong><small>Pasarela de demostración · pago protegido</small></div></div>
              <p><span>Total a pagar</span><strong>{precio(total)}</strong></p>
              <button onClick={pagar} disabled={enviando}>
                {enviando ? <><i className="payment-spinner" /> Procesando pago...</> : <>Pagar ahora <span>{precio(total)}</span></>}
              </button>
              <small>Transacción cifrada · No almacenamos los datos de tu tarjeta</small>
            </div>
          </div>
        ) : c.items.length === 0 ? (
          <div className="empty-cart">
            {c.cambiosPrecio && <AvisoPrecios aviso={c.cambiosPrecio} onEntendido={() => c.setCambiosPrecio(null)} />}
            <IconoCarrito />
            <h3>Tu carrito está vacío</h3>
            <p>Aún no has agregado pizzas. Explora el menú y arma tu pedido.</p>
            <button className="button button-primary" onClick={() => { c.cerrar(); ir("/menu"); }}>Ver el menú</button>
          </div>
        ) : (
          <>
            {c.cambiosPrecio && <AvisoPrecios aviso={c.cambiosPrecio} onEntendido={() => c.setCambiosPrecio(null)} />}
            <div className="cart-items">
              {c.items.map((i) => (
                <article className="cart-item" key={i.clave}>
                  <img src={i.imagen || "/img/pizza-0.jpg"} alt="" />
                  <div>
                    <h3>{i.nombre}</h3>
                    <p>{i.tamano} · {precio(i.precio)} c/u</p>
                    <strong>{precio(i.precio * i.cantidad)}</strong>
                    <button className="remove-link" onClick={() => c.retirar(i.clave)}>Retirar</button>
                  </div>
                  <div className="quantity">
                    <button onClick={() => c.cambiarCant(i.clave, -1)} disabled={i.cantidad === 1} aria-label={`Menos ${i.nombre} ${i.tamano}`}>−</button>
                    <span aria-live="polite">{i.cantidad}</span>
                    <button onClick={() => c.cambiarCant(i.clave, 1)} aria-label={`Más ${i.nombre} ${i.tamano}`}>+</button>
                  </div>
                </article>
              ))}
            </div>
            {c.errorLimite && <div className="inline-notice error" role="alert"><strong>Cantidad máxima</strong><span>{c.errorLimite}</span></div>}
            <div className="coupon-row">
              <input placeholder="Código de cupón" aria-label="Código de cupón" maxLength={30} value={cupon} onChange={(e) => { setCupon(e.target.value); setEstadoCupon(null); }} />
              <button onClick={aplicarCupon} disabled={estadoCupon?.tipo === "cargando"}>{estadoCupon?.tipo === "cargando" ? "Validando…" : "Aplicar"}</button>
            </div>
            {estadoCupon && estadoCupon.tipo !== "cargando" && (
              <div className={`coupon-feedback ${estadoCupon.tipo}`} role="status">
                <strong>{estadoCupon.tipo === "success" ? "Cupón aplicado" : "No se aplicó el cupón"}</strong>
                <span>{estadoCupon.tipo === "success" ? `Tu descuento del ${porcentaje}% ya está en el total.` : estadoCupon.mensaje}</span>
              </div>
            )}
            <div className="cart-totals">
              <p><span>Subtotal preliminar</span><strong>{precio(c.subtotal)}</strong></p>
              <p><span>Envío{tipo === "Domicilio" ? ` · ${zona.nombre}` : ""}</span><strong>{envio === 0 ? "Gratis" : precio(envio)}</strong></p>
              {descuento > 0 && <p className="discount"><span>Descuento</span><strong>− {precio(descuento)}</strong></p>}
              <p className="total"><span>Total</span><strong>{precio(total)}</strong></p>
            </div>
            <button className="checkout-button" onClick={c.irAlPago}>Ir al pago <span>{precio(total)}</span></button>
            <small className="secure-note">{esCliente ? "Pago seguro · Entrega estimada 35–45 min" : "Necesitas iniciar sesión como cliente para pagar"}</small>
          </>
        )}
      </aside>
    </>
  );
}
