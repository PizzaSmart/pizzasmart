import { useEffect, useRef, useState } from "react";
import { CUENTAS_DEMO, MODO_DEMO } from "../api/demo.js";
import { useAuth } from "../context/AuthContext.jsx";
import { nombreRol } from "../lib/sesion.js";
import { Flecha } from "./Iconos.jsx";

/** Modal de acceso del mockup V4 (T2-03/T2-07): inicio de sesión, registro y mensajes de autorización.
 *  Avisos: "required" = hay que entrar para pagar; "expired" = la sesión venció. */
export default function AuthModal() {
  const { modal, cerrarModal, iniciarSesion, registrar } = useAuth();
  const [modo, setModo] = useState("login");
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [persistir, setPersistir] = useState(true);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const caja = useRef(null);
  const primero = useRef(null);
  const pulsoFondo = useRef(false); // el clic empezó en el fondo (no al seleccionar texto dentro del cuadro)

  useEffect(() => { if (modal) { setModo(modal.modo); setError(""); } }, [modal]);
  useEffect(() => { if (modal) primero.current?.focus(); }, [modal, modo]);
  useEffect(() => {
    if (!modal) return undefined;
    const f = (e) => e.key === "Escape" && cerrarModal();
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, [modal, cerrarModal]);

  if (!modal) return null;
  const aviso = modal.aviso;
  const cambiarModo = (m) => { setModo(m); setError(""); };

  const atraparTab = (e) => {
    if (e.key !== "Tab") return;
    const f = caja.current?.querySelectorAll('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])');
    if (!f?.length) return;
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  };

  const enviar = async (e) => {
    e.preventDefault();
    setError("");
    if (modo === "register") {
      if (nombre.trim().length < 3) return setError("Escribe tu nombre completo.");
      if (password.length < 8) return setError("La contraseña debe tener al menos 8 caracteres.");
      if (password !== confirmar) return setError("Las contraseñas no coinciden.");
    }
    setEnviando(true);
    try {
      if (modo === "login") await iniciarSesion(email, password, persistir);
      else await registrar(nombre, email, password);
      setPassword(""); setConfirmar("");
    } catch (err) {
      if (err.esRed) setError(err.message);
      else if (err.esValidacion && err.detalles?.length) setError(err.detalles.map((d) => d.mensaje).join(" "));
      else setError(err.message ?? "No pudimos completar la solicitud.");
    } finally { setEnviando(false); }
  };

  return (
    <div className="login-overlay visible" onMouseDown={(e) => { pulsoFondo.current = e.target === e.currentTarget; }} onClick={(e) => { if (pulsoFondo.current && e.target === e.currentTarget) cerrarModal(); pulsoFondo.current = false; }}>
      <div className="login-modal" ref={caja} role="dialog" aria-modal="true" aria-labelledby="auth-title" onKeyDown={atraparTab} onClick={(e) => e.stopPropagation()}>
        <button className="login-close" onClick={cerrarModal} aria-label="Cerrar">×</button>
        <div className="login-brand">PIZZA<span>SMART</span></div>
        <div className="auth-tabs" role="tablist" aria-label="Acceso">
          <button type="button" role="tab" aria-selected={modo === "login"} className={modo === "login" ? "active" : ""} onClick={() => cambiarModo("login")}>Iniciar sesión</button>
          <button type="button" role="tab" aria-selected={modo === "register"} className={modo === "register" ? "active" : ""} onClick={() => cambiarModo("register")}>Registrarse</button>
        </div>
        <p className="eyebrow">{modo === "login" ? "ACCESO AL SISTEMA" : "NUEVA CUENTA"}</p>
        <h2 id="auth-title">{modo === "login" ? "Bienvenido de nuevo." : "Únete a PizzaSmart."}</h2>
        <p>{modo === "login" ? "Inicia sesión como cliente, empleado o administrador." : "Crea una cuenta de cliente para pedir y seguir tus pizzas."}</p>

        {modo === "login" && aviso === "expired" && (
          <div className="inline-notice warning" role="alert"><strong>Sesión vencida</strong><span>Por seguridad cerramos tu sesión. Inicia sesión de nuevo para continuar.</span></div>
        )}
        {modo === "login" && aviso === "required" && (
          <div className="inline-notice info" role="status"><strong>Inicia sesión para pagar</strong><span>Tu carrito está guardado. Entra con tu cuenta de cliente para continuar.</span></div>
        )}
        {!!error && (
          <div className="inline-notice error" role="alert"><strong>{modo === "login" ? "No pudimos iniciar sesión" : "Revisa tu registro"}</strong><span>{error}</span></div>
        )}

        <form onSubmit={enviar}>
          {modo === "register" && (
            <label>Nombre completo<input ref={primero} type="text" autoComplete="name" value={nombre} onChange={(e) => { setNombre(e.target.value); setError(""); }} required /></label>
          )}
          <label>Correo electrónico<input ref={modo === "login" ? primero : undefined} type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(""); }} required /></label>
          <label>Contraseña<input type="password" autoComplete={modo === "login" ? "current-password" : "new-password"} value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }} minLength={modo === "register" ? 8 : undefined} required /></label>
          {modo === "register" && (
            <label>Confirmar contraseña<input type="password" autoComplete="new-password" value={confirmar} onChange={(e) => { setConfirmar(e.target.value); setError(""); }} minLength={8} required /></label>
          )}
          {modo === "login" ? (
            <div className="login-options"><label><input type="checkbox" checked={persistir} onChange={(e) => setPersistir(e.target.checked)} /> Mantener sesión temporal</label></div>
          ) : MODO_DEMO && <p className="local-account-note">Cuenta de demostración: tus datos se guardan únicamente en este navegador.</p>}
          <button className="login-submit" type="submit" disabled={enviando}>
            {enviando ? "Un momento..." : modo === "login" ? "Iniciar sesión" : "Crear mi cuenta"} <Flecha />
          </button>
        </form>

        {modo === "login" && MODO_DEMO && (
          <div className="demo-access">
            <strong>Acceso de demostración</strong>
            <span>Elige una cuenta para autocompletar los campos.</span>
            <div className="demo-list">
              {CUENTAS_DEMO.map((c) => (
                <button key={c.rol} type="button" onClick={() => { setEmail(c.email); setPassword(c.password); setError(""); }}>
                  <b>{nombreRol(c.rol)}</b><small>{c.email} · {c.password}</small>
                </button>
              ))}
            </div>
          </div>
        )}
        <button type="button" className="auth-switch" onClick={() => cambiarModo(modo === "login" ? "register" : "login")}>
          {modo === "login" ? "¿No tienes cuenta? Regístrate" : "¿Ya tienes cuenta? Inicia sesión"}
        </button>
      </div>
    </div>
  );
}
