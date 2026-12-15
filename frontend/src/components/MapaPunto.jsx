import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CAJA, CENTRO } from "../lib/ciudad.js";
import "./MapaPunto.css";

const PIN = L.divIcon({ className: "mapa-pin", html: "<span></span>", iconSize: [28, 36], iconAnchor: [14, 34] });

/** Mapa de OpenStreetMap (Leaflet, sin claves) con un pin. Se toca el mapa o se arrastra el pin y se avisa con
 *  `onPunto(lat, lon)`. Solo deja moverse por Pamplona. `punto` = [lat, lon] | null. */
export default function MapaPunto({ punto = null, onPunto, editable = true, etiqueta = "Mapa de Pamplona" }) {
  const contenedor = useRef(null);
  const mapa = useRef(null);
  const marca = useRef(null);
  const aviso = useRef(onPunto);
  aviso.current = onPunto;

  useEffect(() => {
    const m = L.map(contenedor.current, {
      center: punto ?? CENTRO, zoom: punto ? 16 : 14, minZoom: 11, maxZoom: 19,
      maxBounds: [[CAJA.latMin, CAJA.lonMin], [CAJA.latMax, CAJA.lonMax]], maxBoundsViscosity: 1,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    if (editable) m.on("click", (e) => aviso.current?.(e.latlng.lat, e.latlng.lng));
    mapa.current = m;
    return () => { m.remove(); mapa.current = null; marca.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    if (!punto) { marca.current?.remove(); marca.current = null; return; }
    if (!marca.current) {
      marca.current = L.marker(punto, { icon: PIN, draggable: editable, keyboard: false }).addTo(m);
      marca.current.on("dragend", () => { const p = marca.current.getLatLng(); aviso.current?.(p.lat, p.lng); });
    } else marca.current.setLatLng(punto);
    m.setView(punto, Math.max(m.getZoom(), 16));
  }, [punto?.[0], punto?.[1], editable]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={contenedor} className="mapa-punto" role="application" aria-label={etiqueta} />;
}
