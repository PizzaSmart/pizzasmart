import { Component } from "react";

/**
 * Red de seguridad de la interfaz (T4-24): si una pantalla falla al dibujarse, en lugar de quedar en
 * blanco se muestra un mensaje amable con «Reintentar». No muestra detalles técnicos al cliente (van a
 * la consola). Se reinicia sola al cambiar `resetKey` (por ejemplo, al navegar a otra ruta).
 */
export default class ErrorBoundary extends Component {
  state = { fallo: false };

  static getDerivedStateFromError() { return { fallo: true }; }

  componentDidCatch(error, info) {
    console.error("Error de interfaz:", error, info?.componentStack);
  }

  componentDidUpdate(anterior) {
    if (this.state.fallo && anterior.resetKey !== this.props.resetKey) this.setState({ fallo: false });
  }

  reintentar = () => this.setState({ fallo: false });

  render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <section className="section-wrap page-shell">
        <div className="empty-state-card stats-empty" role="alert">
          <div className="empty-symbol">!</div>
          <h3>Algo salió mal</h3>
          <p>Tuvimos un problema al mostrar esta página. No es culpa tuya: puedes intentarlo de nuevo o volver al inicio.</p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
            <button className="button button-primary" onClick={this.reintentar}>Reintentar</button>
            <button className="button" style={{ border: "1px solid var(--line)", color: "#fff", background: "transparent" }}
              onClick={() => window.location.assign("/")}>Volver al inicio</button>
          </div>
        </div>
      </section>
    );
  }
}
