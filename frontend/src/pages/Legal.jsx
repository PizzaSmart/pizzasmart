import { Link } from "react-router-dom";

function Pagina({ etiqueta, titulo, children }) {
  return (
    <section className="section-wrap page-shell legal-page">
      <p className="eyebrow">{etiqueta}</p>
      <h1>{titulo}</h1>
      <div className="legal-body">{children}</div>
      <p><Link to="/menu">← Volver al menú</Link></p>
    </section>
  );
}

/** Términos de uso (versión de demostración del proyecto académico). */
export function Terminos() {
  return (
    <Pagina etiqueta="LEGAL" titulo="Términos del servicio">
      <p>PizzaSmart es un <strong>proyecto académico</strong> de demostración. Estos términos aplican a esta versión de prueba.</p>
      <h2>Uso del sitio</h2>
      <p>Puedes explorar el menú, usar el asistente y simular pedidos. Los pedidos de esta versión no se preparan ni se entregan.</p>
      <h2>Pagos</h2>
      <p>La pasarela es de demostración: no se realiza ningún cobro y no se almacenan datos de tarjetas ni de cuentas de pago.</p>
      <h2>Cuentas</h2>
      <p>Las cuentas de prueba (cliente, empleado y administrador) son públicas. No uses contraseñas reales que uses en otros sitios.</p>
      <h2>Disponibilidad</h2>
      <p>El sitio puede reiniciarse o cambiar sin aviso. Los datos de prueba pueden borrarse en cualquier momento.</p>
      <h2>Contacto</h2>
      <p><a href="mailto:hola@pizzasmart.co">hola@pizzasmart.co</a></p>
    </Pagina>
  );
}

/** Política de privacidad (versión de demostración del proyecto académico). */
export function Privacidad() {
  return (
    <Pagina etiqueta="LEGAL" titulo="Política de privacidad">
      <p>Esta es una <strong>versión de demostración</strong> de un proyecto académico. Te explicamos qué datos usa.</p>
      <h2>Datos que se usan</h2>
      <p>Al registrarte: nombre y correo. Al pedir: nombre de quien recibe, teléfono, dirección y los productos del pedido. Los pedidos se guardan en la base de datos del proyecto para poder mostrarlos en «Mis pedidos» y en el tablero del personal.</p>
      <h2>Lo que no se guarda</h2>
      <p>No se almacenan datos de tarjetas ni de cuentas de pago: la pasarela es de demostración. El correo de «¿Quieres novedades?» no se guarda en esta versión.</p>
      <h2>Asistente con IA</h2>
      <p>Si escribes una pregunta libre, el texto se envía a un proveedor de IA para redactar la respuesta. No escribas datos personales en el chat.</p>
      <h2>Tus datos</h2>
      <p>Puedes pedir que se borre tu cuenta de prueba escribiendo a <a href="mailto:hola@pizzasmart.co">hola@pizzasmart.co</a>.</p>
    </Pagina>
  );
}
