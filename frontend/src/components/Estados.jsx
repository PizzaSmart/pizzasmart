/** Estados reutilizables con las clases del mockup V6: carga (esqueleto), aviso/error y vacío. */
export function EsqueletoTarjetas({ cantidad = 6 }) {
  return (
    <div className="pizza-grid" aria-busy="true" aria-label="Cargando pizzas">
      {Array.from({ length: cantidad }, (_, i) => (
        <article key={i} className="pizza-card skeleton-card" aria-hidden="true">
          <div className="pizza-image skeleton" />
          <div className="pizza-content">
            <div className="skeleton skeleton-line w60" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line w40" />
          </div>
        </article>
      ))}
    </div>
  );
}

/** tono: "danger" (error, rojo) | "warn" (advertencia, ámbar) | "info" (naranja). */
export function Aviso({ titulo, children, tono = "danger", accion, role }) {
  const clase = tono === "warn" ? "warning" : tono === "info" ? "info" : "error";
  return (
    <div className={`inline-notice ${clase}`} role={role ?? (tono === "info" ? "status" : "alert")}>
      <strong>{titulo}</strong>
      {children && <span>{children}</span>}
      {accion && <div className="notice-actions">{accion}</div>}
    </div>
  );
}

export function EstadoVacio({ simbolo, titulo, children, accion }) {
  return (
    <div className="empty-state-card catalog-empty">
      {simbolo && <div className="empty-symbol">{simbolo}</div>}
      <h3>{titulo}</h3>
      {children && <p>{children}</p>}
      {accion}
    </div>
  );
}
