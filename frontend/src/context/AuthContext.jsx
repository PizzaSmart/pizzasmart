import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { iniciarSesion as apiLogin, registrarCliente as apiRegistro } from "../api/auth.js";
import { configurarSesionApi } from "../api/cliente.js";
import { borrarSesion, esPersonal, estaVencido, expiracionDe, guardarSesion, leerSesion, ROL_CLIENTE } from "../lib/sesion.js";
import { useToast } from "./Toast.jsx";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

/** Sesión, modal de acceso y avisos de autorización (HU-05, T2-03/T2-07).
 *  `aviso` del modal: "required" (hay que entrar para pagar), "expired" (sesión vencida) o null. */
export function AuthProvider({ children }) {
  const navegar = useNavigate();
  const toast = useToast();
  const [sesion, setSesion] = useState(() => leerSesion());
  const [modal, setModal] = useState(null); // {modo: "login"|"register", aviso}
  const tokenRef = useRef(sesion?.token ?? null);
  tokenRef.current = sesion?.token ?? null;

  const cerrarModal = useCallback(() => setModal(null), []);
  const abrirLogin = useCallback((aviso = null) => setModal({ modo: "login", aviso }), []);
  const abrirRegistro = useCallback(() => setModal({ modo: "register", aviso: null }), []);

  const salir = useCallback(() => { borrarSesion(); setSesion(null); }, []);

  /** El servidor respondió 401 con token, o el token llegó a su fecha de expiración. */
  const expirar = useCallback(() => {
    if (!tokenRef.current) return;
    salir();
    navegar("/");
    setModal({ modo: "login", aviso: "expired" });
  }, [salir, navegar]);

  // Layout effect, no useEffect: al recargar una pantalla del panel (F5), sus peticiones iniciales se lanzan en el
  // useEffect de la pantalla, que corre ANTES que el de este proveedor. Los efectos de layout de todo el árbol corren
  // antes que cualquier useEffect, así la primera petición ya sabe leer el token (antes salía sin él y daba 401).
  useLayoutEffect(() => { configurarSesionApi({ obtenerToken: () => tokenRef.current, alExpirar: expirar }); }, [expirar]);

  // Vence la sesión a la hora indicada por el JWT, aunque el usuario no haga nada.
  useEffect(() => {
    if (!sesion?.token) return undefined;
    const exp = expiracionDe(sesion.token);
    if (exp === null) return undefined;
    const t = setTimeout(expirar, Math.max(0, Math.min(exp - Date.now(), 2 ** 31 - 1)));
    return () => clearTimeout(t);
  }, [sesion?.token, expirar]);

  const abrirSesion = useCallback((respuesta, persistir, mensaje) => {
    const s = { token: respuesta.access_token, usuario: respuesta.usuario };
    if (estaVencido(s.token)) throw new Error("El servidor entregó un token vencido.");
    guardarSesion(s, persistir);
    setSesion(s);
    setModal(null);
    navegar(esPersonal(s.usuario.rol) ? "/panel" : "/");
    toast(mensaje(s.usuario));
    return s.usuario;
  }, [navegar, toast]);

  const iniciarSesion = useCallback(async (email, password, persistir = true) => {
    const r = await apiLogin(email.trim().toLowerCase(), password);
    return abrirSesion(r, persistir, (u) => `Sesión iniciada como ${u.nombre}.`);
  }, [abrirSesion]);

  const registrar = useCallback(async (nombre, email, password) => {
    const r = await apiRegistro(nombre.trim(), email.trim().toLowerCase(), password);
    return abrirSesion(r, true, (u) => `Cuenta creada. ¡Bienvenido, ${u.nombre}!`);
  }, [abrirSesion]);

  /** «Mi cuenta»: el servidor cambió datos del usuario (p. ej. el correo); la sesión y el token siguen igual. */
  const actualizarUsuario = useCallback((usuario) => {
    setSesion((actual) => {
      if (!actual) return actual;
      const nueva = { ...actual, usuario: { ...actual.usuario, ...usuario } };
      guardarSesion(nueva, Boolean(leerSesion()));
      return nueva;
    });
  }, []);

  const cerrarSesion = useCallback(() => {
    salir();
    navegar("/");
    window.scrollTo?.({ top: 0 });
    toast("Sesión cerrada. ¡Hasta pronto!");
  }, [salir, navegar, toast]);

  const valor = useMemo(() => ({
    sesion, usuario: sesion?.usuario ?? null,
    esCliente: sesion?.usuario?.rol === ROL_CLIENTE,
    modal, abrirLogin, abrirRegistro, cerrarModal,
    iniciarSesion, registrar, cerrarSesion, expirar, actualizarUsuario,
  }), [sesion, modal, abrirLogin, abrirRegistro, cerrarModal, iniciarSesion, registrar, cerrarSesion, expirar, actualizarUsuario]);

  return <AuthCtx.Provider value={valor}>{children}</AuthCtx.Provider>;
}
