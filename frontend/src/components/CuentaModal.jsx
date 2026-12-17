import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cambiarEmail, cambiarPassword } from "../api/auth.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/Toast.jsx";
import { esCuentaDemo, nombreRol } from "../lib/sesion.js";
import { Flecha } from "./Iconos.jsx";

/** «Mi cuenta»: se abre al tocar el nombre de usuario en la cabecera. Permite cambiar la contraseña o el correo;
 *  en ambos casos pide la contraseña actual (así nadie cambia los datos desde una sesión que quedó abierta). */
export default function CuentaModal({ onCerrar }) {
  const { usuario, actualizarUsuario } = useAuth();
  const toast = useToast();
  const [pestana, setPestana] = useState("password");
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [emailNuevo, setEmailNuevo] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const caja = useRef(null);
  const primero = useRef(null);
  const pulsoFondo = useRef(false);

  useEffect(() => { primero.current?.focus(); }, [pestana]);
  useEffect(() => {
    const f = (e) => e.key === "Escape" && onCerrar();
    document.addEventListener("keydown", f);
    return () => document.removeEventListener("keydown", f);
  }, [onCerrar]);

  const cambiarPestana = (p) => { setPestana(p); setError(""); setActual(""); setNueva(""); setConfirmar(""); setEmailNuevo(""); };
  const limpiar = (poner) => (e) => { poner(e.target.value); setError(""); };

  const atraparTab = (e) => {
    if (e.key !== "Tab") return;
    const f = caja.current?.querySelectorAll('button:not([disabled]), input:not([disabled])');
    if (!f?.length) return;
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  };

  const enviar = async (e) => {
    e.preventDefault();
    setError("");
    if (pestana === "password") {
      if (nueva.length < 8) return setError("La contraseña nueva debe tener al menos 8 caracteres.");
      if (nueva !== confirmar) return setError("Las contraseñas no coinciden.");
      if (nueva === actual) return setError("La contraseña nueva debe ser distinta de la actual.");
    } else if (!/^\S+@\S+\.\S+$/.test(emailNuevo.trim())) return setError("Escribe un correo válido.");
    setEnviando(true);
    try {
      if (pestana === "password") {
        await cambiarPassword({ password_actual: actual, password_nueva: nueva, confirmar_password: confirmar });
        toast("Contraseña actualizada.");
      } else {
        const u = await cambiarEmail({ email_nuevo: emailNuevo.trim().toLowerCase(), password_actual: actual });
        actualizarUsuario(u);
        toast("Correo actualizado.");
      }
      onCerrar();
    } catch (err) {
      if (err.esRed) setError(err.message);
      else if (err.esValidacion && err.detalles?.length) setError(err.detalles.map((d) => d.mensaje).join(" "));
      else setError(err.message ?? "No pudimos completar la solicitud.");
    } finally { setEnviando(false); }
  };

  const demo = esCuentaDemo(usuario.email);
  // En un portal: la cabecera tiene efectos (desenfoque) que encierran a los elementos fijos y cortaban la ventana.
  return createPortal(
    <div className="login-overlay visible" onMouseDown={(e) => { pulsoFondo.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (pulsoFondo.current && e.target === e.currentTarget) onCerrar(); pulsoFondo.current = false; }}>
      <div className="login-modal" ref={caja} role="dialog" aria-modal="true" aria-labelledby="cuenta-title" onKeyDown={atraparTab} onClick={(e) => e.stopPropagation()}>
        <button className="login-close" onClick={onCerrar} aria-label="Cerrar">×</button>
        <div className="login-brand">PIZZA<span>SMART</span></div>
        <p className="eyebrow">MI CUENTA</p>
        <h2 id="cuenta-title">{usuario.nombre}</h2>
        <p>{usuario.email} · {nombreRol(usuario.rol)}</p>

        {demo ? (
          <div className="inline-notice info" role="status">
            <strong>Cuenta de demostración</strong>
            <span>Su correo y su contraseña no se pueden cambiar, porque son públicos y los usa todo el equipo. Crea tu propia cuenta con «Registrarse» para probar esta opción.</span>
          </div>
        ) : (<>
        <div className="auth-tabs" role="tablist" aria-label="Datos de la cuenta">
          <button type="button" role="tab" aria-selected={pestana === "password"} className={pestana === "password" ? "active" : ""} onClick={() => cambiarPestana("password")}>Cambiar contraseña</button>
          <button type="button" role="tab" aria-selected={pestana === "email"} className={pestana === "email" ? "active" : ""} onClick={() => cambiarPestana("email")}>Cambiar correo</button>
        </div>

        {!!error && <div className="inline-notice error" role="alert"><strong>No pudimos guardar el cambio</strong><span>{error}</span></div>}

        <form onSubmit={enviar}>
          {pestana === "email" && (
            <label>Correo nuevo<input ref={primero} type="email" autoComplete="email" value={emailNuevo} onChange={limpiar(setEmailNuevo)} required /></label>
          )}
          <label>Contraseña actual<input ref={pestana === "password" ? primero : undefined} type="password" autoComplete="current-password" value={actual} onChange={limpiar(setActual)} required /></label>
          {pestana === "password" && (
            <>
              <label>Contraseña nueva<input type="password" autoComplete="new-password" value={nueva} onChange={limpiar(setNueva)} minLength={8} required /></label>
              <label>Confirmar contraseña nueva<input type="password" autoComplete="new-password" value={confirmar} onChange={limpiar(setConfirmar)} minLength={8} required /></label>
            </>
          )}
          <button className="login-submit" type="submit" disabled={enviando}>
            {enviando ? "Un momento..." : pestana === "password" ? "Guardar contraseña" : "Guardar correo"} <Flecha />
          </button>
        </form>
        </>)}
      </div>
    </div>,
    document.body,
  );
}
