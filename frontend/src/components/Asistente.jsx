import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { cargarCatalogoCompleto, pedirRecomendaciones } from "../api/recomendaciones.js";
import { iaSigueDisponible, preguntarIa } from "../api/asistente.js";
import { IconoPizza } from "./Iconos.jsx";
import { PASO_DE_CAMPO, RAPIDAS, TEXTOS, clasificarMensaje, consultaLocal, etiquetaPensando, preguntaDelPaso, sinIngredientes, tiempoDePensar, usaIa } from "../lib/asistente.js";

// En las pruebas el asistente contesta de inmediato; en la tienda «piensa» un momento (ver RITMO en asistente.js).
const RITMO_POR_DEFECTO = import.meta.env?.MODE === "test" ? () => 0 : tiempoDePensar;
import { precio, urlImagen } from "../lib/formato.js";

const VACIO = { si: null, no: null, presupuesto: null, personas: null };
const PLACEHOLDER = ["Ej. chorizo y queso", "Ej. cebolla", "Ej. 60000", "Ej. 3"];
const PREGUNTAS = [TEXTOS.saludo, TEXTOS.p2, TEXTOS.p3];

/** Asistente guiado (HU-08/HU-09, T3-08). Hace las 4 preguntas una por una y, al terminar la P4, consulta
 *  POST /recomendaciones (T3-13) por medio de api/recomendaciones.js, que traduce las respuestas al contrato;
 *  un 422 trae el mensaje del asistente en detalles[0].mensaje y el chat vuelve a la pregunta de ese campo. */
export default function Asistente({ abierto, onCerrar, onAbrir, ritmo = RITMO_POR_DEFECTO }) {
  const navegar = useNavigate();
  const idRef = useRef(0);
  const catalogoRef = useRef(null);
  const finRef = useRef(null);
  const campoRef = useRef(null);
  const nuevo = (m) => ({ id: ++idRef.current, ...m });

  const [mensajes, setMensajes] = useState(() => [nuevo({ rol: "bot", texto: TEXTOS.saludo })]);
  const [paso, setPaso] = useState(0); // 0 sí · 1 no · 2 presupuesto · 3 personas · 4 terminado
  const [datos, setDatos] = useState(VACIO);
  const [conflicto, setConflicto] = useState(null); // {ingredientes:[...]}
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false); // false o el texto del indicador («Escribiendo…», «Buscando pizzas…»)
  const iaRef = useRef(true); // pasa a false si el servidor no tiene IA: no se vuelve a esperar por ella
  const turnoRef = useRef(0); // cambia al reiniciar: una respuesta que llega tarde de una conversación anterior se descarta

  /** El asistente «piensa» antes de contestar. Devuelve false si mientras tanto se reinició la conversación. */
  const pausa = useCallback(async (tipo, textoCliente = "", yaEsperado = 0) => {
    const turno = turnoRef.current;
    setPensando(etiquetaPensando(tipo));
    const ms = Math.max(0, ritmo(tipo, textoCliente) - yaEsperado);
    if (ms > 0) await new Promise((r) => setTimeout(r, ms));
    return turno === turnoRef.current;
  }, [ritmo]);

  const agregar = useCallback((...ms) => setMensajes((l) => [...l, ...ms.map(nuevo)]), []);

  useEffect(() => {
    if (!abierto) return undefined;
    const f = (e) => e.key === "Escape" && onCerrar();
    document.addEventListener("keydown", f);
    campoRef.current?.focus();
    return () => document.removeEventListener("keydown", f);
  }, [abierto, onCerrar]);
  useEffect(() => { finRef.current?.scrollIntoView?.({ block: "end" }); }, [mensajes, pensando]);

  const reiniciar = useCallback(() => {
    setMensajes([nuevo({ rol: "bot", texto: TEXTOS.saludo })]);
    turnoRef.current += 1;
    setPaso(0); setDatos(VACIO); setConflicto(null); setTexto(""); setPensando(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const irAlMenu = useCallback(() => { onCerrar(); navegar("/menu"); }, [navegar, onCerrar]);
  const verPizza = useCallback((s) => { onCerrar(); navegar(`/pizza/${s.producto_id}?variante=${s.variante_id}`); }, [navegar, onCerrar]);

  async function consultar(d) {
    const turno = turnoRef.current;
    const inicio = Date.now();
    setPensando(etiquetaPensando("recomendar"));
    try {
      let r;
      try {
        r = await pedirRecomendaciones({ ingredientes_si: [d.si], ingredientes_no: [d.no], presupuesto: d.presupuesto, personas: d.personas });
      } catch (e) {
        if (!(e.status === 404 || e.status === 405)) throw e;
        // El servidor no tiene la ruta (modo demo): cálculo local con la misma forma de respuesta.
        catalogoRef.current ??= await cargarCatalogoCompleto();
        const local = consultaLocal({ productos: catalogoRef.current, ...d });
        if (local.error) throw Object.assign(new Error(local.error.mensaje), { status: 422, detalles: [local.error] });
        r = local.respuesta;
      }
      if (!(await pausa("recomendar", "", Date.now() - inicio)) || turno !== turnoRef.current) return;
      mostrar(r);
    } catch (e) {
      if (turno !== turnoRef.current) return;
      if (e.status === 422 || e.esValidacion) return corregir(e, d);
      agregar({ rol: "bot", error: true, texto: e.esRed ? "No pude conectarme para buscar pizzas. Revisa tu conexión e inténtalo de nuevo." : "No pude buscar pizzas en este momento. Inténtalo de nuevo.",
        acciones: [{ texto: "Reintentar", alHacer: () => consultar(d) }, { texto: "Ver el menú completo", alHacer: irAlMenu }] });
    } finally { setPensando(false); }
  }

  /** 422: se muestra el mensaje del servidor y se vuelve a la pregunta del campo con problema. */
  function corregir(e, d) {
    const det = e.detalles?.[0] ?? {};
    const campo = Object.keys(PASO_DE_CAMPO).find((c) => String(det.campo ?? "").includes(c));
    agregar({ rol: "bot", texto: det.mensaje ?? e.message ?? TEXTOS.noEntendi });
    if (campo === undefined) return setPaso(0);
    if (det.ingredientes?.length) { setConflicto({ ingredientes: det.ingredientes }); setDatos(d); return setPaso(1); }
    setDatos({ ...d, [campo === "ingredientes_si" ? "si" : campo === "ingredientes_no" ? "no" : campo]: null });
    setPaso(PASO_DE_CAMPO[campo]);
  }

  function mostrar(r) {
    const recs = (r.recomendaciones ?? []).slice(0, 3);
    const aviso = [r.nota, r.no_reconocidos?.length ? `No reconocí: ${r.no_reconocidos.join(", ")}. Seguí con lo demás.` : null].filter(Boolean).join(" ");
    if (recs.length) agregar({ rol: "bot", texto: r.mensaje, tarjetas: recs, aviso });
    else agregar({ rol: "bot", texto: r.mensaje, tarjetas: r.alternativas?.length ? r.alternativas.slice(0, 3) : undefined, aviso, acciones: [{ texto: "Ajustar respuestas", alHacer: reiniciar }, { texto: "Ver el menú completo", alHacer: irAlMenu }] });
    setPaso(4);
  }

  /** Guarda la respuesta del paso; si ya están las cuatro (p. ej. tras un 422) consulta, si no pregunta la siguiente. */
  async function guardar(campo, valor, siguientePaso) {
    const d = { ...datos, [campo]: valor };
    setDatos(d);
    if (Object.values(d).every((v) => v !== null)) return consultar(d);
    if (!(await pausa("respuesta", valor))) return;
    setPensando(false);
    setPaso(siguientePaso);
    if (siguientePaso <= 2) agregar({ rol: "bot", texto: PREGUNTAS[siguientePaso] });
    else agregar({ rol: "bot", texto: TEXTOS.p4 });
  }

  async function responder(valor) {
    const respuesta = String(valor).trim();
    if (!respuesta || pensando) return;
    setTexto("");
    agregar({ rol: "usuario", texto: respuesta });

    // Alcance (T4-14): la hora, la fecha y las dudas de la pizzería se contestan; lo ajeno al negocio se
    // redirige con respeto. Si la IA generativa está disponible, ella contesta las dudas, las preguntas sobre
    // pizzas y lo fuera de tema (siempre dentro de la pizzería); si no, contestan las reglas. En todos los casos
    // el asistente repite la pregunta en curso y NO toma el mensaje como respuesta.
    if (!conflicto) {
      const c = clasificarMensaje(respuesta, paso, new Date(), Math.random);
      if (c.tipo !== "respuesta" || c.pregunta) {
        const deIa = usaIa(c) ? await contestarConIa(respuesta) : null;
        if (deIa === false) return; // se reinició mientras pensaba
        if (deIa === null && c.tipo === "respuesta") { setPensando(false); return guardarRespuesta(respuesta); } // sin IA: como antes
        if (deIa === null && !(await pausa(c.tipo, respuesta))) return;
        setPensando(false);
        return agregar({ rol: "bot", texto: `${deIa ?? c.texto} ${preguntaDelPaso(paso)}`.trim() });
      }
    }
    return guardarRespuesta(respuesta);
  }

  /** Pide la respuesta a la IA (T4-14). Devuelve el texto, null si hay que usar las reglas o false si se reinició. */
  async function contestarConIa(mensaje) {
    if (!iaRef.current) return null;
    const turno = turnoRef.current;
    const inicio = Date.now();
    setPensando(etiquetaPensando("ia"));
    try {
      const r = await preguntarIa({ mensaje, paso });
      if (!(await pausa("ia", mensaje, Date.now() - inicio))) return false;
      return r?.texto || null;
    } catch (e) {
      if (!iaSigueDisponible(e)) iaRef.current = false;
      return turno === turnoRef.current ? null : false;
    }
  }

  async function guardarRespuesta(respuesta) {
    if (conflicto) { // «Sí lo quiero» (se quita de «no») / «No lo quiero» (se quita de «sí»)
      const quiere = /^s[ií]/i.test(respuesta);
      const campo = quiere ? "no" : "si";
      const d = { ...datos, [campo]: sinIngredientes(datos[campo], conflicto.ingredientes).join(", ") || "Ninguno" };
      setConflicto(null); setDatos(d);
      if (Object.values(d).every((v) => v !== null)) return consultar(d);
      if (!(await pausa("respuesta", respuesta))) return;
      setPensando(false);
      return (setPaso(2), agregar({ rol: "bot", texto: TEXTOS.p3 }));
    }
    if (paso === 0) return guardar("si", respuesta, 1);
    if (paso === 1) return guardar("no", respuesta, 2);
    if (paso === 2) return guardar("presupuesto", respuesta, 3);
    if (paso === 3) return guardar("personas", respuesta, 4);
  }

  const rapidas = conflicto ? ["Sí lo quiero", "No lo quiero"] : [RAPIDAS.p1, RAPIDAS.p2, RAPIDAS.p3, RAPIDAS.p4][paso] ?? [];
  const etiquetaRapida = (r) => (paso === 3 && !conflicto ? `${r} ${r === "1" ? "persona" : "personas"}` : r);
  const placeholder = PLACEHOLDER[paso] ?? "";

  return (
    <>
      {abierto && (
        <div className="assistant-window" role="dialog" aria-label="Asistente PizzaSmart">
          <div className="chat">
            <div className="chat-head">
              <div><strong>Asistente PizzaSmart</strong><small>Te ayudo a elegir tu pizza</small></div>
              <div className="chat-head-actions">
                {paso > 0 && <button className="chat-actions-reset" onClick={reiniciar} style={{ border: "1px solid var(--line)", color: "#fff", background: "transparent", borderRadius: 8, padding: "8px 10px", fontSize: 11 }}>Empezar de nuevo</button>}
                <button className="chat-close" onClick={onCerrar} aria-label="Cerrar asistente">×</button>
              </div>
            </div>
            <div className="chat-body" role="log" aria-live="polite" aria-label="Conversación con el asistente">
              {mensajes.map((m) => (
                <div key={m.id} className={`chat-msg ${m.rol === "usuario" ? "user" : ""}`}>
                  <p>{m.texto}</p>
                  {m.nota && <div className="inline-notice warning" role="status"><span>{m.nota}</span></div>}
                  {m.tarjetas && (
                    <div className="reco-list">
                      {m.tarjetas.map((s) => (
                        <article className="reco-card" key={`${s.producto_id}-${s.variante_id}`}>
                          {urlImagen(s.imagen_url) ? <img src={urlImagen(s.imagen_url)} alt={`Pizza ${s.nombre}`} /> : <div className="cat-noimg">Sin imagen</div>}
                          <div>
                            <span className="reco-badge">{s.etiqueta}</span>
                            <h3>{s.nombre} <small>· {s.cantidad > 1 ? `${s.cantidad} × ${s.tamano}` : s.tamano}</small></h3>
                            <strong>{precio(s.precio_unitario)}{s.cantidad > 1 ? <small> c/u · total {precio(s.total)}</small> : null}</strong>
                            <p>{s.razon}</p>
                            <button onClick={() => verPizza(s)}>Ver detalle y pedir</button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                  {m.aviso && <div className="inline-notice info" role="status"><span>{m.aviso}</span></div>}
                  {m.acciones && (
                    <div className="chat-actions">{m.acciones.map((a) => <button key={a.texto} onClick={a.alHacer}>{a.texto}</button>)}</div>
                  )}
                </div>
              ))}
              {pensando && <div className="chat-msg thinking"><p role="status" aria-label={pensando}><span className="typing-dots" aria-hidden="true"><i /><i /><i /></span>{pensando}</p></div>}
              <div ref={finRef} />
            </div>
            {paso < 4 ? (
              <>
                <div className="chip-row">
                  {rapidas.map((r) => <button key={r} type="button" onClick={() => responder(r)} disabled={Boolean(pensando)}>{etiquetaRapida(r)}</button>)}
                </div>
                <form className="chat-input" onSubmit={(e) => { e.preventDefault(); responder(texto); }}>
                  <input ref={campoRef} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={conflicto ? "Sí lo quiero / No lo quiero" : placeholder} aria-label="Tu respuesta" disabled={Boolean(pensando)} />
                  <button type="submit" aria-label="Enviar" disabled={Boolean(pensando)}>Enviar</button>
                </form>
              </>
            ) : (
              <div className="chat-input done">
                <button onClick={reiniciar}>Nueva consulta</button>
                <button onClick={irAlMenu}>Ir al menú</button>
              </div>
            )}
          </div>
        </div>
      )}
      <button type="button" className={`assistant-fab ${abierto ? "active" : ""}`} onClick={abierto ? onCerrar : onAbrir}
        aria-label={abierto ? "Cerrar asistente PizzaSmart" : "Abrir asistente PizzaSmart"} aria-expanded={abierto}>
        <IconoPizza />
      </button>
    </>
  );
}
