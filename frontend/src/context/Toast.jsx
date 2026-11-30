import { createContext, useCallback, useContext, useRef, useState } from "react";

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

/** Aviso flotante breve (clase .toast del mockup). */
export function ToastProvider({ children }) {
  const [texto, setTexto] = useState(null);
  const timer = useRef(null);
  const mostrar = useCallback((t) => {
    setTexto(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setTexto(null), 3600);
  }, []);
  return (
    <ToastCtx.Provider value={mostrar}>
      {children}
      {texto && <div className="toast" role="status">{texto}</div>}
    </ToastCtx.Provider>
  );
}
