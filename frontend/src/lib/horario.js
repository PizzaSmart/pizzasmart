/** Horario de atención del local (hora de Colombia, todos los días). Fuente única para portada, chat y servidor. */
export const HORA_APERTURA = "12:00";
export const HORA_CIERRE = "23:00";
export const HORARIO_TEXTO = "Atendemos todos los días de 12:00 m. a 11:00 p. m.";

const aMinutos = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };

/** Minutos desde medianoche en Colombia (UTC-5, sin horario de verano). */
export function minutosEnColombia(ahora = new Date()) {
  return (ahora.getUTCHours() * 60 + ahora.getUTCMinutes() - 300 + 1440) % 1440;
}

export function estaAbierto(ahora = new Date()) {
  const m = minutosEnColombia(ahora);
  return m >= aMinutos(HORA_APERTURA) && m < aMinutos(HORA_CIERRE);
}

/** Texto de la insignia de la portada. */
export const textoInsignia = (ahora = new Date()) =>
  estaAbierto(ahora) ? `Abierto ahora · hasta las ${HORA_CIERRE}` : `Cerrado ahora · abrimos a las ${HORA_APERTURA}`;
