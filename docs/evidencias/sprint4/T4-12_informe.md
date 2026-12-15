# T4-12 · Proceso completo de compra e instrucciones de instalación

Responsable: lealdidier2018-blip · Estado: **ejecutado** · 2026-12-06.
Instrucciones: [`docs/INSTALACION.md`](../../INSTALACION.md).

## 1. Proceso completo de compra (automático, PostgreSQL real)
`tests/test_compra_completa_bd.py` · **2 passed** (dentro de los 286 de `T4-11_T4-12_pytest_salida.txt`).

| Paso | Comprobación | Resultado |
|---|---|---|
| Registro | La cuenta nueva nace como CLIENTE y ya trae sesión | PASA |
| Catálogo y detalle | «Desde» = variante más barata; se elige Margarita Mediana | PASA |
| Cotización | Subtotal = 2 × precio; Zona cercana 5.000; total = subtotal − descuento + envío | PASA |
| Pedido | 201, código PS-1051 o siguiente, estado PENDIENTE, total igual al cotizado | PASA |
| Mis pedidos | El cliente ve su pedido con 2 unidades | PASA |
| Tablero del empleado | Aparece en PENDIENTE; saltar a ENTREGADO da 409; avanza paso a paso | PASA |
| Cliente ve la entrega | Comprobante en ENTREGADO con `actualizado_en` posterior a la creación | PASA |
| Base de datos | Total cuadra, línea con precio histórico, pedido ligado a la cuenta | PASA |
| Recoger en local con cupón | Sin envío ni dirección, PIZZA10 descuenta el 10 % | PASA |

## 2. Instalación seguida paso a paso en limpio
En Windows 10 con PostgreSQL 18 (base nueva), Python 3.11 y Node 26:

| Paso | Resultado |
|---|---|
| `python -m scripts.inicializar_bd` | Esquema, 3 cuentas demo y datos del mockup V4 cargados. Se encontró y corrigió un fallo con la salida redirigida en Windows (ver T4-11). |
| `uvicorn app.main:app` → `GET /salud` | `{"estado":"ok","entorno":"desarrollo"}` |
| Login de empleado → tablero → cambio de estado | 200 / 409 / 200, como dice el contrato |
| `GET /productos` | Pamplona «desde» = 28.900 |
| `npm run build` (frontend) | Compila sin errores |
| `npm test` (frontend) | 28 passed |

---

> **Alcance y autoría:** esta tarea se rige por `docs/NOTA_ALCANCE_Y_AUTORIA.md` (adicionales y responsable real de cada commit).
