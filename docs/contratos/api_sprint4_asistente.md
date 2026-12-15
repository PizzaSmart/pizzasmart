# Contrato de API · Sprint 4 · Asistente con IA (T4-14)

Base `/api/v1`, mismas reglas que el [contrato del Sprint 2](api_sprint2.md). **Público**: no necesita token.

## POST /asistente/mensaje
Responde con IA generativa (Gemini u otro proveedor compatible con OpenAI) a una **pregunta o mensaje libre** del chat. No recomienda pizzas: las recomendaciones siguen saliendo de `POST /recomendaciones` (reglas). La IA solo recibe la carta y las zonas de envío reales como contexto.

Cuerpo:
```json
{"mensaje": "¿qué pizza lleva tomate?", "paso": 0}
```
| Campo | Regla |
|---|---|
| `mensaje` | Obligatorio, 1 a 500 caracteres. |
| `paso` | Opcional, 0 a 3: pregunta del chat guiado en la que va el cliente (0 gustos · 1 evitar · 2 presupuesto · 3 personas). |

Respuesta 200: `{"texto": "…", "fuente": "ia"}`

| Respuesta | Cuándo | Qué hace el frontend |
|---|---|---|
| `503 SERVICIO_NO_DISPONIBLE` | Sin `IA_API_KEY`, o el proveedor falla/tarda (`IA_TIMEOUT_S`, 8 s por defecto) | Contesta con sus reglas; el cliente nunca se queda sin respuesta |
| `422 DATOS_INVALIDOS` | Mensaje vacío o de más de 500 caracteres | Mensaje de error |

Configuración (solo backend, `backend/.env`): `IA_API_KEY`, `IA_URL`, `IA_MODELO`, `IA_TIMEOUT_S`. La clave nunca se sube al repositorio ni llega al navegador. Si el proveedor responde 404 por modelo retirado, cambiar `IA_MODELO` (con `gemini-3.5-flash-lite` se probó 200 el 14-dic-2026) y **reiniciar** el backend: el `.env` se lee solo al arrancar.

> Función **adicional** al alcance original (ver `docs/ADICIONALES_ALCANCE.md`, A6).
