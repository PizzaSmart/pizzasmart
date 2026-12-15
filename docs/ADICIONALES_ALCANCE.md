# Anexo A · Funciones adicionales al alcance original

**Versión:** actualización de Sprint 4 (15-dic-2026). **Estado:** aprobado por el equipo como *adicionales* (no reemplazan ni modifican los requisitos originales).

## 1. Por qué existe este anexo
El PRD (§2) y el SRS declaran como **"No en esta versión"**: pagos, facturación, inventario, domicilios/geolocalización, notificaciones, **cuentas de clientes** y puntos de fidelidad; y el TRD indica que *"los usuarios son exclusivamente administradores y empleados"*. El mockup final de Figma (V4) y el código entregado incluyen varias piezas que van más allá de eso. Para mantener trazabilidad, se registran aquí como **funciones adicionales**: se construyeron, funcionan y tienen pruebas, pero **no forman parte de los criterios de aceptación originales** de las 11 HU.

## 2. Registro de adicionales

| # | Adicional | Qué se implementó | Dónde está | Alcance original afectado |
|---|---|---|---|---|
| A1 | Cuentas de cliente | Registro, inicio de sesión y `GET /auth/me`; rol `CLIENTE` en `usuarios` | `POST /api/v1/auth/registro`, `/auth/login`; `AuthModal.jsx` | PRD/SRS "cuentas de clientes"; TRD "usuarios solo admin/empleado" |
| A2 | Mis pedidos y seguimiento | Historial del cliente y estado del pedido ("Seguimiento en vivo") | `GET /pedidos/mis`, `GET /pedidos/{id}`; páginas de pedidos | "No en esta versión: notificaciones"; HU de tablero (solo personal) |
| A3 | Domicilio con zonas, tarifa y estimación por dirección | Entrega a domicilio con costo por distancia. En el Sprint 4 se agregó la estimación del envío a partir de la dirección escrita (ciudad, búsqueda de la dirección, distancia al local y zona resultante, con mapa del punto) y la administración de las zonas y de la ubicación del local | tabla `zonas_envio`; `POST /pedidos/cotizacion`; `POST /envio/estimar`, `GET /envio/zonas`; `GET/POST/PUT /admin/envio/zonas`; `GET/PUT /admin/envio/local`, `POST /admin/envio/local/buscar`; `EnvioPorDireccion.jsx`, `ZonasAdmin.jsx`, `LocalAdmin.jsx` | "domicilios/geolocalización" |
| A4 | Métodos de pago en el checkout | Selección de PSE, Nequi, Daviplata y efectivo; **no hay pasarela real ni cobro** (solo se guarda la elección) | columna `pedidos.pago`; checkout | "pagos" |
| A5 | Cupones de descuento | Códigos con porcentaje y descuento en el total | tabla `cupones`; campo `cupon` en `POST /pedidos/cotizacion` y `POST /pedidos` | PRD "Podría: promociones simples" (parcial) |
| A6 | Chat con IA | Asistente guiado por reglas + IA generativa (Gemini) solo para preguntas; si la IA falla, responde por reglas | `POST /api/v1/asistente/mensaje`; `Asistente.jsx` | SRS: IA "opcional"; ampliado con preguntas libres |
| A7 | Estadísticas de administración | KPIs (ventas, ticket promedio, unidades) y productos más vendidos para ADMIN; la pantalla Estadísticas reemplazó a la antigua «Más vendidas» | `GET /admin/estadisticas/productos-mas-vendidos` | HU de reporte básico (se amplía con KPIs) |
| A8 | Top 5 más vendidas público | Panel y chat consultan los más vendidos sin autenticarse | `GET /recomendaciones/mas-vendidas` | — |
| A9 | Auditoría de cambios | Tabla `auditoria` con triggers en 6 tablas (usuario, IP, user-agent; sin `password_hash`) | `database/auditoria_triggers.sql` | Ninguno (mejora de seguridad); cumple T2-22 |
| A10 | Administración de categorías, cupones y usuarios | Pantallas del panel para crear, editar, activar y eliminar categorías y cupones, y para crear empleados/administradores, cambiar rol y activar o desactivar usuarios; validaciones y componentes comunes de formularios | `GET/POST/PUT/DELETE /admin/categorias`; `GET/POST/PATCH/DELETE /admin/cupones`, `GET /cupones/{codigo}`; `GET/POST/PATCH /admin/usuarios`; `CategoriasAdmin.jsx`, `CuponesAdmin.jsx`, `UsuariosAdmin.jsx` | HU de administración de catálogo (solo productos); "cuentas" |
| A11 | Manejo de errores y avisos | Formato común de error en la API (500 con CORS, 503 si la base cae), pantalla de error con Reintentar, aviso sin conexión y página 403 con salida según el rol | `app/core/errores.py`; `ErrorBoundary.jsx`, `AvisoSinRed.jsx`, `RutaProtegida.jsx` | Ninguno (mejora de calidad) |

## 3. Cambios de arquitectura y datos respecto a lo propuesto

| Tema | Documento original | Implementado |
|---|---|---|
| Backend | Node.js + Express ("propuesto") | **Python + FastAPI** (psycopg) |
| Base de datos | 8 tablas | **10 tablas de negocio** (las 8 originales + `zonas_envio` y `cupones`) **+ `auditoria`** |
| Roles | ADMIN y EMPLEADO | ADMIN, EMPLEADO y **CLIENTE** |
| Pruebas | no especificado | pytest (backend) y vitest (frontend) |

La elección de FastAPI figura ya en el plan de 4 semanas (`PizzaSmart_Tareas_por_Sprint_4_Semanas.docx`); los demás documentos se alinean con ese plan.

## 4. Tareas adicionales a las 56 oficiales
T2-15, T2-16, T2-17, T2-18, T2-19, T2-21, T2-22 (auditoría de tablas), T4-16 y T4-17 (auditoría con triggers) y las tareas T4-18 a T4-41 del Sprint 4 (animaciones, envío por dirección, panel de administración, manejo de errores, cupones, usuarios, estadísticas). Aparecen en el historial de commits; se registran en el Anexo B con su autor.

## 5. Reglas para lo adicional
1. No afectan los criterios de aceptación de las HU oficiales ni su calificación.
2. Los datos de demostración y las cuentas demo se usan en la **beta publicada** (Vercel + Render + Neon) para la revisión del proyecto. Sus contraseñas son públicas y no guardan datos reales; si el sitio sigue abierto después de la entrega, deben cambiarse (al menos la del administrador). La guía de despliegue está en `docs/DESPLIEGUE.md`.
3. Los métodos de pago son solo informativos; ningún dato de pago se procesa ni almacena.
4. Cualquier nuevo adicional se agrega a este anexo antes de fusionarse a `develop`.
