# Contratos de API

Base: `/api/v1`. Errores: `{"error": {"codigo", "mensaje", "detalles": []}}`. Última verificación contra el backend real: 14-dic-2026 (ver `docs/evidencias/sprint4/VERIFICACION_CONTRATOS.md`).

| Documento | Cubre |
|---|---|
| [api_sprint2.md](api_sprint2.md) | Auth, catálogo, pedidos, cotización |
| [api_sprint3.md](api_sprint3.md) | Tablero de pedidos y cambio de estado |
| [api_recomendaciones.md](api_recomendaciones.md) | `POST /recomendaciones`, `GET /recomendaciones/mas-vendidas` |
| [api_sprint4_asistente.md](api_sprint4_asistente.md) | `POST /asistente/mensaje` (IA) |
| [api_sprint4_estadisticas.md](api_sprint4_estadisticas.md) | Estadísticas de administración |
| `../sprint3/CONTRATO_T3-09_CATALOGO_ADMIN.md` | Catálogo de administración |

Los PDF «Contratos por sprint» son los compromisos de trabajo del equipo al inicio de cada sprint (no son contratos de API). Se actualizaron el 14-dic-2026 para reflejar el stack real (FastAPI en lugar de Express; sin fijar el número de tablas en T1-09). Los cambios de alcance están en `docs/ADICIONALES_ALCANCE.md`.
