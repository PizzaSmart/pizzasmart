import { useEffect, useState } from "react";

const haySinRed = () => typeof navigator !== "undefined" && navigator.onLine === false;

/** Barra fija que aparece cuando el navegador pierde la conexión a internet y se va sola al volver (T4-24). */
export default function AvisoSinRed() {
  const [sinRed, setSinRed] = useState(haySinRed);
  const [volvio, setVolvio] = useState(false);

  useEffect(() => {
    let temporizador;
    const caer = () => { clearTimeout(temporizador); setVolvio(false); setSinRed(true); };
    const volver = () => { setSinRed(false); setVolvio(true); temporizador = setTimeout(() => setVolvio(false), 3000); };
    window.addEventListener("offline", caer);
    window.addEventListener("online", volver);
    return () => { clearTimeout(temporizador); window.removeEventListener("offline", caer); window.removeEventListener("online", volver); };
  }, []);

  if (!sinRed && !volvio) return null;
  const estilo = { position: "fixed", left: 0, right: 0, top: 0, zIndex: 130, padding: "10px 16px", textAlign: "center", fontSize: 13, fontWeight: 700, color: "#fff",
    background: sinRed ? "#8f2a1c" : "#1f6b3a" };
  return (
    <div role="status" aria-live="polite" style={estilo}>
      {sinRed ? "Sin conexión a internet. Revisa tu red: algunas cosas no cargarán hasta que vuelva." : "Conexión recuperada."}
    </div>
  );
}
