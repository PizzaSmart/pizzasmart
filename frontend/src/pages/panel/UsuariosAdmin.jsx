import { useState } from "react";
import { cambiarUsuario, crearUsuario, listarUsuarios } from "../../api/usuarios.js";
import Campo from "../../components/admin/Campo.jsx";
import ModalAdmin from "../../components/admin/ModalAdmin.jsx";
import { Aviso, EstadoVacio } from "../../components/Estados.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/Toast.jsx";
import { useApi } from "../../hooks/useApi.js";
import { cuerpoUsuario, errorParaCampos, etiquetaActivo, etiquetaRol, ROLES, validarUsuario } from "../../lib/validacionAdmin.js";
import "./AdminTablas.css";

/** Pestaña del panel (se registra sola en Panel.jsx). */
export const pestana = { ruta: "usuarios", etiqueta: "Usuarios", orden: 60 };

/** Usuarios y roles (T4-37). Solo ADMIN: ver, cambiar rol, activar o desactivar y crear personal. */
export default function UsuariosAdmin() {
  const { usuario: yo } = useAuth();
  const toast = useToast();
  const { datos, error, cargando, reintentar } = useApi((signal) => listarUsuarios({ signal }), []);
  const [creando, setCreando] = useState(false);
  const [trabajando, setTrabajando] = useState(null); // id del usuario que se está cambiando
  const [errorAccion, setErrorAccion] = useState(null);
  const usuarios = datos ?? [];

  async function crear(cuerpo) {
    await crearUsuario(cuerpo);
    setCreando(false);
    toast(`Cuenta de ${cuerpo.nombre} creada como ${etiquetaRol(cuerpo.rol).toLowerCase()}. Entrégale la contraseña temporal.`);
    reintentar();
  }
  async function cambiar(u, parche, mensaje) {
    setTrabajando(u.id); setErrorAccion(null);
    try { await cambiarUsuario(u.id, parche); toast(mensaje); } catch (e) { setErrorAccion(e); } finally { setTrabajando(null); reintentar(); }
  }

  return (
    <>
      <header className="admin-topbar">
        <div><p>ACCESOS</p><h1>Usuarios y roles</h1></div>
        <div className="admin-actions"><button className="primary" disabled={!datos} onClick={() => setCreando(true)}>+ Crear empleado o administrador</button></div>
      </header>

      {cargando && !datos && <p className="detail-note" role="status">Cargando usuarios…</p>}
      {error && <Aviso titulo={error.esProhibido ? "Solo el administrador gestiona los usuarios" : "No pudimos cargar los usuarios"} accion={<button className="notice-button" onClick={reintentar}>Reintentar</button>}>{error.message}</Aviso>}
      {errorAccion && <Aviso titulo="No se pudo completar la acción" accion={<button className="notice-button" onClick={() => setErrorAccion(null)}>Entendido</button>}>{errorAccion.message}</Aviso>}
      {datos && usuarios.length === 0 && <EstadoVacio simbolo="US" titulo="No hay usuarios">Crea la primera cuenta de personal.</EstadoVacio>}

      {usuarios.length > 0 && (
        <div className="adm-scroll">
          <table className="adm-tabla">
            <caption>Las cuentas no se eliminan: se desactivan para conservar el historial. Tu propia cuenta no puede perder el rol de administrador ni desactivarse.</caption>
            <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              {usuarios.map((u) => {
                const esYo = u.id === yo?.id;
                return (
                  <tr key={u.id}>
                    <td data-etiqueta="Nombre"><strong>{u.nombre}</strong>{esYo && <span className="adm-etiqueta"> tú</span>}</td>
                    <td data-etiqueta="Correo">{u.email}</td>
                    <td data-etiqueta="Rol">
                      <select aria-label={`Rol de ${u.nombre}`} value={u.rol} disabled={esYo || trabajando === u.id}
                        onChange={(e) => cambiar(u, { rol: e.target.value }, `${u.nombre} ahora es ${etiquetaRol(e.target.value).toLowerCase()}.`)}>
                        {Object.entries(ROLES).map(([valor, nombre]) => <option key={valor} value={valor}>{nombre}</option>)}
                      </select>
                    </td>
                    <td data-etiqueta="Estado"><span className={`adm-etiqueta ${u.activo ? "on" : "off"}`}>{etiquetaActivo(u.activo)}</span></td>
                    <td data-etiqueta="Acciones">
                      <div className="adm-acciones">
                        <button disabled={esYo || trabajando === u.id} aria-label={`${u.activo ? "Desactivar" : "Activar"} a ${u.nombre}`}
                          onClick={() => cambiar(u, { activo: !u.activo }, u.activo ? `Cuenta de ${u.nombre} desactivada: ya no puede iniciar sesión.` : `Cuenta de ${u.nombre} activada.`)}>
                          {u.activo ? "Desactivar" : "Activar"}
                        </button>
                        {esYo && <small className="adm-motivo">No puedes cambiar tu propio rol ni desactivar tu cuenta.</small>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {creando && <FormularioUsuario usuarios={usuarios} onCancelar={() => setCreando(false)} onGuardar={crear} />}
    </>
  );
}

function FormularioUsuario({ usuarios, onCancelar, onGuardar }) {
  const [form, setForm] = useState({ nombre: "", email: "", password: "", rol: "EMPLEADO" });
  const [intentado, setIntentado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorServidor, setErrorServidor] = useState(null);
  const { valido, errores } = validarUsuario(form, usuarios);
  const delServidor = errorParaCampos(errorServidor, "email");
  const mostrar = { ...(intentado ? errores : {}), ...delServidor.campos };
  const cambiar = (parche) => { setErrorServidor(null); setForm((f) => ({ ...f, ...parche })); };

  async function enviar(e) {
    e.preventDefault();
    setIntentado(true);
    if (!valido) { document.querySelector(".form-modal .invalid")?.focus(); return; }
    setGuardando(true);
    try { await onGuardar(cuerpoUsuario(form)); } catch (err) { setErrorServidor(err); setGuardando(false); }
  }

  return (
    <ModalAdmin titulo="Crear cuenta de personal" etiqueta="NUEVO USUARIO" onCerrar={onCancelar} ocupado={guardando}>
      <form onSubmit={enviar} noValidate>
        <Campo etiqueta="Nombre *" error={mostrar.nombre}>{(p) => <input {...p} value={form.nombre} maxLength={100} autoComplete="off" onChange={(e) => cambiar({ nombre: e.target.value })} />}</Campo>
        <Campo etiqueta="Correo *" error={mostrar.email}>{(p) => <input {...p} type="email" value={form.email} maxLength={150} autoComplete="off" onChange={(e) => cambiar({ email: e.target.value })} />}</Campo>
        <Campo etiqueta="Rol *" error={mostrar.rol}>{(p) => (
          <select {...p} value={form.rol} onChange={(e) => cambiar({ rol: e.target.value })}>
            <option value="EMPLEADO">{ROLES.EMPLEADO}</option><option value="ADMIN">{ROLES.ADMIN}</option>
          </select>
        )}</Campo>
        <Campo etiqueta="Contraseña temporal *" ayuda="Mínimo 8 caracteres. Entrégala en persona; la persona debería cambiarla al entrar." error={mostrar.password}>{(p) => <input {...p} type="password" value={form.password} maxLength={128} autoComplete="new-password" onChange={(e) => cambiar({ password: e.target.value })} />}</Campo>
        {delServidor.general && <Aviso titulo="No se guardó">{delServidor.general}</Aviso>}
        <div className="adm-form-acciones">
          <button type="submit" className="primary" disabled={guardando}>{guardando ? "Creando…" : "Crear cuenta"}</button>
          <button type="button" onClick={onCancelar} disabled={guardando}>Cancelar</button>
        </div>
      </form>
    </ModalAdmin>
  );
}
