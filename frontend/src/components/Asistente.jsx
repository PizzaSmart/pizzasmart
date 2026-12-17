import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { cargarCatalogoCompleto, pedirRecomendaciones } from "../api/recomendaciones.js";
import { masVendidas } from "../api/ventas.js";
import { listarMisPedidos } from "../api/pedidos.js";
import { useAuth } from "../context/AuthContext.jsx";
import { normalizarRanking, textoUnidades } from "../lib/ventas.js";
import { iaSigueDisponible, preguntarIa } from "../api/asistente.js";
import "./Asistente.css";
import { IconoPizza } from "./Iconos.jsx";
import { PASO_DE_CAMPO, RAPIDAS, interpretarPresupuesto, TEXTOS, clasificarMensaje, consultaLocal, TELEFONO, esPreguntaDePedido, etiquetaPensando, pizzasMencionadas, preguntaDelPaso, respuestaPedido, sinIngredientes, tiempoDePensar, usaIa } from "../lib/asistente.js";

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
  const { usuario } = useAuth() ?? {};
  const idRef = useRef(0);
  const catalogoRef = useRef(null);
  const finRef = useRef(null);
  const campoRef = useRef(null);
  const refocoRef = useRef(false); // el cliente escribió en el campo: al terminar de «pensar» el cursor vuelve ahí
  const fabRef = useRef(null);
  const cerrarRef = useRef(onCerrar);
  cerrarRef.current = onCerrar;
  const abortRef = useRef(null);
  const nuevo = (m) => ({ id: ++idRef.current, ...m });

  const [mensajes, setMensajes] = useState(() => [nuevo({ rol: "bot", texto: TEXTOS.saludo })]);
  const [paso, setPaso] = useState(0); // 0 sí · 1 no · 2 presupuesto · 3 personas · 4 terminado
  const [datos, setDatos] = useState(VACIO);
  const [conflicto, setConflicto] = useState(null); // {ingredientes:[...]}
  const [texto, setTexto] = useState("");
  const [lento, setLento] = useState(false);
  const [pensando, setPensando] = useState(false); // false o el texto del indicador («Escribiendo…», «Buscando pizzas…»)
  // Conversación libre: el cliente preguntó algo fuera del guion y el asistente contestó. Mientras tanto no se muestran los
  // botones de ingredientes, presupuesto o personas (no tienen que ver con lo que se está hablando); quedan «Ver las más
  // vendidas» y «Seguir con la recomendación», que retoma la pregunta guiada en que iba.
  const [modoLibre, setModoLibre] = useState(false);
  const ultimoEnvioRef = useRef({ texto: "", en: 0 });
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

  // Al abrir: el foco pasa al campo «Tu respuesta». Al cerrar (Esc, ×, o ir a otra pantalla): el foco vuelve a quien
  // abrió el asistente (T4-01, accesibilidad). Si ese botón ya no existe, al botón flotante.
  useEffect(() => {
    if (!abierto) return undefined;
    const quienAbrio = document.activeElement;
    const f = (e) => e.key === "Escape" && cerrarRef.current();
    document.addEventListener("keydown", f);
    campoRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", f);
      abortRef.current?.abort();
      const destino = quienAbrio?.isConnected && quienAbrio !== document.body ? quienAbrio : fabRef.current;
      destino?.focus?.();
    };
  }, [abierto]);
  // Aviso si la búsqueda tarda (servidor gratuito despertando).
  useEffect(() => {
    if (!pensando) { setLento(false); return undefined; }
    const t = setTimeout(() => setLento(true), 6000);
    return () => clearTimeout(t);
  }, [pensando]);
  useEffect(() => { finRef.current?.scrollIntoView?.({ block: "end" }); }, [mensajes, pensando]);
  // El campo se desactiva mientras el asistente piensa y el navegador le quita el cursor: al volver a activarse se
  // devuelve, para seguir escribiendo sin tocar el cuadro otra vez.
  useEffect(() => {
    if (pensando || !abierto || !refocoRef.current) return;
    refocoRef.current = false;
    campoRef.current?.focus();
  }, [pensando, abierto, mensajes.length]);

  const reiniciar = useCallback(() => {
    abortRef.current?.abort();
    setMensajes([nuevo({ rol: "bot", texto: TEXTOS.saludo })]);
    turnoRef.current += 1;
    setPaso(0); setDatos(VACIO); setConflicto(null); setTexto(""); setPensando(false); setModoLibre(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const irAlMenu = useCallback(() => { onCerrar(); navegar("/menu"); }, [navegar, onCerrar]);
  const verPizza = useCallback((s) => { onCerrar(); navegar(`/pizza/${s.producto_id}?variante=${s.variante_id}`); }, [navegar, onCerrar]);

  function cancelarBusqueda() {
    if (!abortRef.current) return;
    abortRef.current.manual = true;
    abortRef.current.abort();
  }

  async function consultar(d) {
    const turno = turnoRef.current;
    const inicio = Date.now();
    abortRef.current?.abort();
    const control = new AbortController();
    abortRef.current = control;
    setPensando(etiquetaPensando("recomendar"));
    try {
      let r;
      // «1e9» o un monto de miles de millones: se corrige aquí con un mensaje claro, sin pasar por el servidor.
      const rp = interpretarPresupuesto(d.presupuesto);
      if (!rp.ok && (rp.motivo === "formato" || rp.motivo === "maximo")) {
        return corregir(Object.assign(new Error(TEXTOS[rp.motivo]), { status: 422, detalles: [{ campo: "presupuesto", mensaje: TEXTOS[rp.motivo] }] }), d);
      }
      try {
        r = await pedirRecomendaciones({ ingredientes_si: [d.si], ingredientes_no: [d.no], presupuesto: d.presupuesto, personas: d.personas }, { signal: control.signal });
      } catch (e) {
        if (!(e.status === 404 || e.status === 405)) throw e;
        // El servidor no tiene la ruta (modo demo): cálculo local con la misma forma de respuesta.
        catalogoRef.current ??= await cargarCatalogoCompleto({ signal: control.signal });
        const local = consultaLocal({ productos: catalogoRef.current, ...d });
        if (local.error) throw Object.assign(new Error(local.error.mensaje), { status: 422, detalles: [local.error] });
        r = local.respuesta;
      }
      if (!(await pausa("recomendar", "", Date.now() - inicio)) || turno !== turnoRef.current) return;
      mostrar(r);
    } catch (e) {
      if (e.name === "AbortError") { // cerró el chat, empezó de nuevo o pulsó «Cancelar»
        if (control.manual) agregar({ rol: "bot", texto: "Cancelé la búsqueda. Puedes intentarlo de nuevo cuando quieras.", acciones: [{ texto: "Reintentar", alHacer: () => consultar(d) }] });
        return;
      }
      if (turno !== turnoRef.current) return;
      if (e.status === 422 || e.esValidacion) return corregir(e, d);
      const texto = e.esTiempoAgotado ? "El servidor tardó demasiado en responder. Puede estar despertando: inténtalo de nuevo en unos segundos."
        : e.esRed ? (e.message.includes("internet") ? "Parece que no tienes conexión a internet. Revísala e inténtalo de nuevo." : "No pude conectarme para buscar pizzas. Revisa tu conexión e inténtalo de nuevo.")
        : "No pude buscar pizzas en este momento. Inténtalo de nuevo.";
      agregar({ rol: "bot", error: true, texto, acciones: [{ texto: "Reintentar", alHacer: () => consultar(d) }, { texto: "Ver el menú completo", alHacer: irAlMenu }] });
    } finally { if (abortRef.current === control) { abortRef.current = null; setPensando(false); } }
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

  /** «Ver las más vendidas» (T4-41): ranking público 1, 2, 3 sin interrumpir las preguntas en curso. */
  async function verMasVendidas() {
    if (pensando) return;
    const turno = turnoRef.current;
    abortRef.current?.abort();
    const control = new AbortController();
    abortRef.current = control;
    agregar({ rol: "usuario", texto: "Ver las más vendidas" });
    setPensando("Buscando las más vendidas…");
    try {
      const r = normalizarRanking(await masVendidas({ limite: 3, signal: control.signal }));
      if (turno !== turnoRef.current) return;
      if (!r.items.length) agregar({ rol: "bot", texto: "Todavía no tengo pizzas para mostrar. Mira el menú completo.", acciones: [{ texto: "Ver el menú completo", alHacer: irAlMenu }] });
      else agregar({ rol: "bot", texto: r.mensaje ?? "Estas son las pizzas más vendidas.", ranking: r });
    } catch (e) {
      if (e.name === "AbortError" || turno !== turnoRef.current) return;
      agregar({ rol: "bot", error: true, texto: "No pude traer las más vendidas ahora. Inténtalo de nuevo.", acciones: [{ texto: "Reintentar", alHacer: verMasVendidas }, { texto: "Ver el menú completo", alHacer: irAlMenu }] });
    } finally { if (abortRef.current === control) { abortRef.current = null; setPensando(false); } }
  }

  function mostrar(r) {
    const recs = (r.recomendaciones ?? []).slice(0, 3);
    const aviso = [r.nota, r.no_reconocidos?.length ? `No reconocí: ${r.no_reconocidos.join(", ")}. Seguí con lo demás.` : null].filter(Boolean).join(" ");
    const alternativas = (r.alternativas ?? []).slice(0, 3);
    const acciones = [{ texto: "Ajustar respuestas", alHacer: reiniciar }, { texto: "Ver el menú completo", alHacer: irAlMenu }];
    if (recs.length) agregar({ rol: "bot", texto: r.mensaje, tarjetas: recs, aviso });
    else agregar({ rol: "bot", texto: alternativas.length ? TEXTOS.sinResultadosCercanas : r.mensaje, tarjetas: alternativas.length ? alternativas : undefined, aviso, acciones });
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

  async function responder(valor, desdeBoton = false) {
    const respuesta = String(valor).trim();
    if (!respuesta || pensando) return;
    // Doble clic rápido en un botón: el segundo envío idéntico (menos de 1 s después) se ignora.
    const ahora = Date.now();
    if (desdeBoton && ultimoEnvioRef.current.texto === respuesta && ahora - ultimoEnvioRef.current.en < 1000) return;
    if (desdeBoton) ultimoEnvioRef.current = { texto: respuesta, en: ahora };
    setTexto("");
    agregar({ rol: "usuario", texto: respuesta });

    // Alcance (T4-14): la hora, la fecha y las dudas de la pizzería se contestan; lo ajeno al negocio se
    // redirige con respeto. Si la IA generativa está disponible, ella contesta las dudas, las preguntas sobre
    // pizzas y lo fuera de tema (siempre dentro de la pizzería); si no, contestan las reglas. En todos los casos
    // el mensaje NO se toma como respuesta a la pregunta en curso, y la respuesta no termina repitiendo esa pregunta:
    // los botones rápidos y el campo de texto siguen mostrando en qué paso va la conversación.
    if (!conflicto) {
      const c = clasificarMensaje(respuesta, Math.min(paso, 3), new Date(), Math.random);
      // Después de la recomendación (paso 4) ya no hay una pregunta en curso: todo lo que no sea un tema de reglas es
      // una duda libre para la IA («y una familiar», «cuál me conviene»).
      if (paso === 4 && c.tipo === "respuesta") c.pregunta = true;
      if (esPreguntaDePedido(c)) return contestarPedido();
      if (c.tipo !== "respuesta" || c.pregunta) {
        const teniaIa = iaRef.current;
        const turnoAntes = turnoRef.current;
        const deIa = usaIa(c) ? await contestarConIa(respuesta) : null;
        if (deIa === false) return; // se reinició mientras pensaba
        // Pregunta libre sobre la pizzería y la IA no contestó: se avisa y se pasa a las preguntas por defecto.
        // Si la IA falló justo ahora, el chat se reinicia (así no queda una conversación a medias); si ya se sabía
        // que no estaba, solo se avisa y se repite la pregunta del paso en que va.
        if (deIa === null && c.tipo === "respuesta" && c.pregunta && (paso === 4 || respuesta.split(/\s+/).length > 2)) {
          setPensando(false);
          if (teniaIa || paso === 4) { reiniciar(); return agregar({ rol: "bot", texto: TEXTOS.iaNoDisponible }); }
          return agregar({ rol: "bot", texto: `${TEXTOS.iaNoDisponible} ${preguntaDelPaso(paso)}`.trim() });
        }
        if (deIa === null && c.tipo === "respuesta") { setPensando(false); return guardarRespuesta(respuesta); } // sin IA: como antes
        if (deIa === null && !(await pausa(c.tipo, respuesta))) return;
        const textoBot = String(deIa ?? c.texto).trim();
        const tarjetas = deIa ? await tarjetasDeLaRespuesta(textoBot) : [];
        if (turnoRef.current !== turnoAntes) return;
        setPensando(false);
        setModoLibre(true);
        return agregar({ rol: "bot", texto: textoBot, tarjetas: tarjetas.length ? tarjetas : undefined });
      }
    }
    return guardarRespuesta(respuesta);
  }

  /** Tarjetas (las mismas de la recomendación guiada) de las pizzas que nombra una respuesta, para verlas en el menú. */
  async function tarjetasDeLaRespuesta(textoRespuesta) {
    try {
      catalogoRef.current ??= await cargarCatalogoCompleto();
      return pizzasMencionadas(textoRespuesta, catalogoRef.current);
    } catch { return []; }
  }

  /** «Seguir con la recomendación»: vuelve a las preguntas guiadas en el paso en que iba. */
  function seguirGuiado() {
    setModoLibre(false);
    if (paso <= 3) agregar({ rol: "bot", texto: preguntaDelPaso(paso) });
  }

  /** Estado real del pedido del cliente (GET /pedidos/mis). Sin sesión o sin pedidos se explica con claridad. */
  async function contestarPedido() {
    const turno = turnoRef.current;
    setPensando("Revisando tu pedido…");
    let pedidos = null;
    let falla = false;
    if (usuario?.rol === "CLIENTE") {
      try { pedidos = await listarMisPedidos(); } catch { falla = true; }
    }
    if (turno !== turnoRef.current) return;
    setPensando(false);
    if (falla) return agregar({ rol: "bot", error: true, texto: "No pude consultar tu pedido en este momento. Revisa en «Mis pedidos» o inténtalo de nuevo en unos segundos.", acciones: [{ texto: "Reintentar", alHacer: contestarPedido }] });
    setModoLibre(true);
    return agregar({ rol: "bot", texto: respuestaPedido({ usuario, pedidos }) });
  }

  /** Pide la respuesta a la IA (T4-14). Devuelve el texto, null si hay que usar las reglas o false si se reinició. */
  async function contestarConIa(mensaje) {
    if (!iaRef.current) return null;
    const turno = turnoRef.current;
    const inicio = Date.now();
    setPensando(etiquetaPensando("ia"));
    try {
      const r = await preguntarIa({ mensaje, paso: paso === 4 ? undefined : paso }); // en el paso 4 no hay pregunta en curso
      if (!(await pausa("ia", mensaje, Date.now() - inicio))) return false;
      return r?.texto || null;
    } catch (e) {
      if (!iaSigueDisponible(e)) iaRef.current = false;
      return turno === turnoRef.current ? null : false;
    }
  }

  async function guardarRespuesta(respuesta) {
    setModoLibre(false);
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
    if (paso === 2) {
      const rp = interpretarPresupuesto(respuesta);
      if (!rp.ok) { // «0», «-5», «1e9»…: se corrige aquí, en la misma pregunta, sin avanzar a «personas»
        if (!(await pausa("respuesta", respuesta))) return;
        setPensando(false);
        return agregar({ rol: "bot", texto: TEXTOS[rp.motivo] ?? TEXTOS.noEntendi });
      }
      return guardar("presupuesto", respuesta, 3);
    }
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
                {(paso > 0 || mensajes.length > 1) && <button className="chat-actions-reset" onClick={reiniciar}>Empezar de nuevo</button>}
                <button className="chat-close" onClick={onCerrar} aria-label="Cerrar asistente">×</button>
              </div>
            </div>
            <div className="chat-body" role="log" aria-live="polite" aria-busy={Boolean(pensando)} aria-label="Conversación con el asistente">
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
                            <span className="reco-badge">{s.etiqueta === "Más entregada" ? "Popular" : s.etiqueta}</span>
                            <h3>{s.nombre} <small>· {s.cantidad > 1 ? `${s.cantidad} × ${s.tamano}` : s.tamano}</small></h3>
                            <strong>{precio(s.precio_unitario)}{s.cantidad > 1 ? <small> c/u · total {precio(s.total)}</small> : null}</strong>
                            <p>{s.razon}</p>
                            <button onClick={() => verPizza(s)}>Ver detalle y pedir</button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                  {m.ranking && (
                    <>
                      <ol className="chat-top" aria-label={m.ranking.tipo === "MAS_VENDIDAS" ? "Pizzas más vendidas" : "Destacadas de la casa"}>
                        {m.ranking.items.map((i, k) => (
                          <li key={`${i.producto_id}-${k}`}>
                            {m.ranking.tipo === "MAS_VENDIDAS" && <b className="chat-top-puesto" aria-label={`Puesto ${i.puesto ?? k + 1}`}>{i.puesto ?? k + 1}</b>}
                            <span><strong>{i.nombre}</strong>{i.categoria ? ` · ${i.categoria}` : ""}
                              {m.ranking.tipo === "MAS_VENDIDAS" && i.unidades != null ? <small>{textoUnidades(i.unidades)} entregadas</small> : null}</span>
                            <button type="button" onClick={() => verPizza({ producto_id: i.producto_id, variante_id: i.variante_id })}>Ver</button>
                          </li>
                        ))}
                      </ol>
                      {m.ranking.aviso && <div className="inline-notice info" role="status"><span>{m.ranking.aviso}</span></div>}
                    </>
                  )}
                  {m.aviso && <div className="inline-notice info" role="status"><span>{m.aviso}</span></div>}
                  {m.acciones && (
                    <div className="chat-actions">{m.acciones.map((a) => <button key={a.texto} onClick={a.alHacer}>{a.texto}</button>)}</div>
                  )}
                </div>
              ))}
              {pensando && (
                <div className="chat-msg thinking">
                  <p role="status" aria-label={lento ? "Esto está tardando más de lo normal" : pensando}>
                    <span className="typing-dots" aria-hidden="true"><i /><i /><i /></span>
                    {lento ? "Esto está tardando más de lo normal: el servidor puede estar despertando. Espera unos segundos…" : pensando}
                  </p>
                  {lento && abortRef.current && <div className="chat-actions"><button onClick={cancelarBusqueda}>Cancelar</button></div>}
                </div>
              )}
              <div ref={finRef} />
            </div>
            {paso < 4 && (
              <>
                <div className="chip-row">
                  <button type="button" className="chip-top" onClick={verMasVendidas} disabled={Boolean(pensando)}>Ver las más vendidas</button>
                  {modoLibre && !conflicto
                    ? <button type="button" onClick={seguirGuiado} disabled={Boolean(pensando)}>Seguir con la recomendación</button>
                    : rapidas.map((r) => <button key={r} type="button" onClick={() => responder(r, true)} disabled={Boolean(pensando)}>{etiquetaRapida(r)}</button>)}
                </div>
              </>
            )}
            {paso === 4 && (
              <div className="chat-input done">
                <button onClick={reiniciar}>Nueva consulta</button>
                <button onClick={verMasVendidas} disabled={Boolean(pensando)}>Ver las más vendidas</button>
                <button onClick={irAlMenu}>Ir al menú</button>
              </div>
            )}
            <form className="chat-input" onSubmit={(e) => { e.preventDefault(); refocoRef.current = Boolean(texto.trim()); responder(texto); }}>
              <input ref={campoRef} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={conflicto ? "Sí lo quiero / No lo quiero" : paso === 4 ? "¿Otra duda? Escríbela aquí" : placeholder} aria-label="Tu respuesta" maxLength={500} disabled={Boolean(pensando)} />
              <button type="submit" aria-label="Enviar" disabled={Boolean(pensando)}>Enviar</button>
            </form>
          </div>
        </div>
      )}
      <button type="button" ref={fabRef} className={`assistant-fab ${abierto ? "active" : ""}`} onClick={abierto ? onCerrar : onAbrir}
        aria-label={abierto ? "Cerrar asistente PizzaSmart" : "Abrir asistente PizzaSmart"} aria-expanded={abierto}>
        <IconoPizza />
      </button>
    </>
  );
}
