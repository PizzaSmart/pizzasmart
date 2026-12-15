import { useCallback, useEffect, useRef, useState } from "react";
import { estimarEnvio } from "../api/envio.js";

export const ESPERA_MS = 800;
export const MIN_CARACTERES = 5;

/** Estados del flujo de dirección (T4-27): "escribiendo" | "calculando" | "resultado" | "fuera" | "noEncontrada" |
 *  "noDisponible" | "otraCiudad" (la dirección no es de Pamplona). */
function clasificar(error) {
  if (error?.codigo === "FUERA_DE_CIUDAD") return { estado: "otraCiudad", error };
  if (error?.codigo === "FUERA_DE_COBERTURA") return { estado: "fuera", error };
  if (error?.codigo === "DIRECCION_NO_ENCONTRADA") return { estado: "noEncontrada", error };
  return { estado: "noDisponible", error };
}

/** Calcula el envío de la dirección: espera 800 ms después de escribir (o se fuerza con `calcular`), cancela la consulta
 *  anterior y nunca muestra el resultado de una dirección vieja. */
export function useEstimacionEnvio({ direccion, activo, estimar = estimarEnvio, espera = ESPERA_MS }) {
  const [salida, setSalida] = useState({ estado: "escribiendo", resultado: null, error: null });
  const control = useRef(null);
  const turno = useRef(0);
  const texto = direccion.trim();

  const ejecutar = useCallback(async (consulta, punto = null) => {
    control.current?.abort();
    const mio = ++turno.current;
    const c = new AbortController();
    control.current = c;
    setSalida({ estado: "calculando", resultado: null, error: null });
    try {
      const resultado = await estimar(consulta, { signal: c.signal, ...(punto ? { latitud: punto[0], longitud: punto[1] } : {}) });
      if (mio === turno.current) setSalida({ estado: "resultado", resultado, error: null });
    } catch (e) {
      if (mio !== turno.current || e?.name === "AbortError") return;
      setSalida({ ...clasificar(e), resultado: null });
    }
  }, [estimar]);

  useEffect(() => {
    if (!activo || texto.length < MIN_CARACTERES) {
      control.current?.abort();
      turno.current += 1;
      setSalida({ estado: "escribiendo", resultado: null, error: null });
      return undefined;
    }
    setSalida((s) => (s.estado === "escribiendo" ? s : { estado: "escribiendo", resultado: null, error: null }));
    const t = setTimeout(() => ejecutar(texto), espera);
    return () => clearTimeout(t);
  }, [texto, activo, espera, ejecutar]);

  useEffect(() => () => { control.current?.abort(); turno.current += 1; }, []);

  const calcular = useCallback(() => { if (activo && texto.length >= MIN_CARACTERES) ejecutar(texto); }, [activo, texto, ejecutar]);
  /** El cliente marcó (o movió) el pin en el mapa: se calcula con ese punto, sin buscar la dirección. */
  const calcularPunto = useCallback((latitud, longitud) => { if (activo && texto.length >= MIN_CARACTERES) ejecutar(texto, [latitud, longitud]); }, [activo, texto, ejecutar]);
  return { ...salida, calcular, calcularPunto, puedeCalcular: activo && texto.length >= MIN_CARACTERES };
}
