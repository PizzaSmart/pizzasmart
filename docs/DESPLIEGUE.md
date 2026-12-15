# Guía de despliegue (Neon + Render + Vercel)

Despliegue de producción de PizzaSmart desde la rama `main`. Orden: **Neon → Render → Vercel → ajustar CORS en Render**.

| Servicio | Qué aloja | Dirección actual |
|---|---|---|
| Neon | Base de datos PostgreSQL | (cadena de conexión privada) |
| Render | API FastAPI | https://pizzasmart-api.onrender.com |
| Vercel | Frontend React | https://pizzasmart-gold.vercel.app |

> Las claves, contraseñas y cadenas de conexión **no se escriben en este repositorio**. Se pegan solo en los paneles de cada servicio.

## 1. Base de datos en Neon

1. Crea un proyecto en https://neon.tech (Postgres 16 o superior).
2. En **Connect**, apaga *Connection pooling* y copia la cadena (`postgresql://...?sslmode=require`).
3. Crea las tablas y los datos desde tu computador. En Git Bash, desde la carpeta `backend`:

```bash
python -m venv .venv && source .venv/Scripts/activate
pip install -r requirements.txt
read -s -p "Cadena de conexión de Neon: " DATABASE_URL; echo; export DATABASE_URL
export JWT_SECRET=temporal_solo_para_inicializar_1234567890
export APP_ENTORNO=produccion
python -m scripts.inicializar_bd --forzar-demo
unset DATABASE_URL
```

`read -s` evita que la cadena se vea en pantalla o quede en el historial. Debe terminar con varios ✔: esquema, envío por zonas, cuentas demo, datos de demostración y auditoría.

Notas:
- `--forzar-demo` es obligatorio con `APP_ENTORNO=produccion` y carga catálogo, zonas, cupones y cuentas de demostración. Para una base sin datos demo, usa `--solo-esquema`.
- Los datos demo **borran** catálogo y pedidos si se vuelven a ejecutar (no borran usuarios).
- Una base que viene del Sprint 2 necesita antes `database/migraciones/T4-09_integridad_pedidos.sql`. Una base nueva no.

## 2. Backend en Render

Servicio nuevo: **New → Web Service**, repositorio `PizzaSmart/pizzasmart`.

| Campo | Valor |
|---|---|
| Branch | `main` |
| Root Directory | `backend` |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Instance type | Free |

Variables de entorno:

| Variable | Valor |
|---|---|
| `PYTHON_VERSION` | `3.11.9` |
| `APP_ENTORNO` | `produccion` |
| `DATABASE_URL` | cadena de Neon (sin pooling) |
| `JWT_SECRET` | clave aleatoria de 32 caracteres o más (`python -c "import secrets; print(secrets.token_urlsafe(48))"`) |
| `CORS_ORIGENES` | dirección del frontend en Vercel, sin `/` al final. Varias separadas por coma |
| `IA_API_KEY` | clave de Gemini (opcional; sin ella el chat usa reglas) |

Opcionales con valor por defecto: `IA_URL`, `IA_MODELO` (`gemini-3.5-flash-lite`), `IA_TIMEOUT_S` (8), `JWT_MINUTOS` (60).

Comprobación: `https://TU-SERVICIO.onrender.com/api/v1/salud` debe responder `{"estado":"ok","entorno":"produccion"}` y `/api/v1/productos` debe listar las pizzas.

## 3. Frontend en Vercel

**Add New → Project**, repositorio `PizzaSmart/pizzasmart`.

| Campo | Valor |
|---|---|
| Production Branch | `main` |
| Root Directory | `frontend` |
| Framework Preset | Vite (lo fija `frontend/vercel.json`) |
| Variable `VITE_API_URL` | `https://TU-SERVICIO.onrender.com/api/v1` |

`VITE_API_URL` se incrusta al compilar: si la cambias, hay que hacer *Redeploy*.

## 4. Cerrar el círculo (CORS)

Con la dirección que dio Vercel, edita `CORS_ORIGENES` en Render y guarda (Render se redespliega solo). Sin este paso el navegador bloquea las llamadas del frontend a la API.

## 5. IA del chat (opcional)

1. Crea una clave en https://aistudio.google.com/apikey con una cuenta del equipo.
2. Pégala en Render como `IA_API_KEY`. Nunca en el frontend, en Vercel ni en el repositorio.
3. Si el proveedor retira el modelo (error 404), cambia `IA_MODELO`. Otro proveedor compatible con OpenAI: cambia `IA_URL`, `IA_MODELO` e `IA_API_KEY`.

Si la IA falla o tarda más de `IA_TIMEOUT_S` segundos, el chat responde con sus reglas.

## 6. Prueba final

1. Abre el sitio sin iniciar sesión: debe cargar el inicio y el menú con las pizzas.
2. Inicia sesión con cada cuenta demo (ver [README](../README.md)) y revisa su flujo: cliente (pedido y seguimiento), empleado (tablero de pedidos) y administrador (panel).
3. Prueba el asistente con una pregunta libre.

## Problemas comunes

| Síntoma | Causa y solución |
|---|---|
| La primera carga tarda cerca de un minuto | Render gratuito se duerme tras ~15 min sin uso. Espera y recarga. |
| Error de CORS en la consola del navegador | `CORS_ORIGENES` no coincide exactamente con la dirección de Vercel (sin `/` final, con `https://`). |
| No salen pizzas, error de red | `VITE_API_URL` mal escrita o sin redesplegar Vercel tras cambiarla. |
| Error 500 en la API | Revisa **Logs** en Render. Suele ser `DATABASE_URL` incorrecta o `JWT_SECRET` vacío o corto. |
| `inicializar_bd` rechazado | Con `APP_ENTORNO=produccion` exige `--forzar-demo` o `--solo-esquema`. |
| El chat nunca da respuestas libres | Falta `IA_API_KEY`, o el modelo fue retirado (`IA_MODELO`). |

## Seguridad

- Si una clave se muestra por error (captura, chat, commit): cámbiala. En Neon: *Reset password*. En Render: edita la variable. La clave de IA se borra y se crea de nuevo en AI Studio.
- Las cuentas demo tienen contraseñas públicas. Si el sitio queda abierto después de la entrega, cambia al menos la del administrador.
- Cada `push` a `main` vuelve a desplegar Render y Vercel.
