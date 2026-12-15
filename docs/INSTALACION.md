# Instalar PizzaSmart en local

Guía para dejar funcionando base de datos, API y frontend en un computador nuevo (T4-12).
Probada en Windows 10 con PostgreSQL 18, Python 3.11 y Node 26; sirve igual en Linux/macOS.

## 1. Requisitos
| Programa | Versión | Para qué |
|---|---|---|
| Git | cualquiera | clonar el repositorio |
| Python | 3.11 o superior | API (FastAPI) |
| Node.js | 18 o superior | frontend (React + Vite) |
| PostgreSQL | 14 o superior, **o** Docker | base de datos |

## 2. Clonar
```bash
git clone https://github.com/PizzaSmart/pizzasmart.git
cd pizzasmart
git checkout main
```

## 3. Base de datos
**Opción A · Docker** (crea usuario, clave y base `pizzasmart`):
```bash
docker compose up -d db
```
**Opción B · PostgreSQL instalado**: crea una base vacía, por ejemplo:
```bash
createdb -U postgres pizzasmart
```

## 4. API (carpeta `backend`)
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows PowerShell
# source .venv/bin/activate       # Linux / macOS
pip install -r requirements.txt
copy .env.example .env            # Linux / macOS: cp .env.example .env
```
Edita `backend/.env`:
- `DATABASE_URL`: con Docker, `postgresql://pizzasmart:pizzasmart@localhost:5432/pizzasmart`;
  con PostgreSQL propio, `postgresql://postgres:TU_CLAVE@localhost:5432/pizzasmart`.
- `JWT_SECRET`: genera una con `python -c "import secrets; print(secrets.token_urlsafe(48))"`.

El `.env` tiene tu clave: **nunca lo subas** al repositorio.

**Asistente con IA (opcional, T4-14).** Sin clave el chat funciona igual, solo con reglas. Para activar la IA, en `backend/.env` escribe `IA_API_KEY=` seguido de tu clave de Google AI Studio (sin comillas ni espacios) y, si el modelo por defecto da 404, cambia `IA_MODELO` (por ejemplo `gemini-3.5-flash-lite`). El `.env` se lee solo al arrancar: reinicia `uvicorn` después de cambiarlo. Contrato en `docs/contratos/api_sprint4_asistente.md`.

Carga tablas, cuentas demo y datos del mockup V4, y arranca la API:
```bash
python -m scripts.inicializar_bd
uvicorn app.main:app --reload
```
Comprueba: http://localhost:8000/api/v1/salud responde `{"estado":"ok",...}` y la documentación
interactiva está en http://localhost:8000/docs.

`inicializar_bd` se puede repetir para reiniciar la demo (borra catálogo y pedidos, no usuarios).

## 5. Frontend (carpeta `frontend`, en otra terminal)
```bash
cd frontend
npm ci
copy .env.example .env            # VITE_API_URL=http://localhost:8000/api/v1
npm run dev
```
Abre http://localhost:5173.

## 6. Cuentas de prueba
| Rol | Correo | Contraseña |
|---|---|---|
| Cliente | `cliente@pizzasmart.co` | `Cliente123*` |
| Empleado | `empleado@pizzasmart.co` | `Empleado123*` |
| Administrador | `admin@pizzasmart.co` | `Admin123*` |

Son solo para desarrollo y la beta: sus contraseñas son públicas.

## 7. Comprobar que todo funciona
Proceso completo de compra: entra como cliente, agrega pizzas, confirma el pedido y mira el comprobante;
luego entra como empleado y avanza el pedido `PENDIENTE → EN_PREPARACION → ENTREGADO`.

Pruebas automáticas (desde `backend`, con una base **vacía** solo para pruebas):
```powershell
$env:TEST_DATABASE_URL="postgresql://postgres:TU_CLAVE@localhost:5432/pizzasmart_test"
$env:JWT_SECRET="clave-de-pruebas-de-mas-de-32-caracteres-xxxxx"
pytest
```
`tests/test_compra_completa_bd.py` recorre la compra completa contra PostgreSQL. Sin `TEST_DATABASE_URL`
las pruebas con base real se saltan. En el frontend: `npm test`.

## 8. Problemas comunes
| Síntoma | Solución |
|---|---|
| `503` «La base de datos no está configurada» | Falta `DATABASE_URL` en `backend/.env`. |
| `503` «No se pudo conectar con la base de datos» | PostgreSQL apagado, o usuario/clave/puerto mal en `DATABASE_URL`. |
| El login responde 500 o dice que falta `JWT_SECRET` | `JWT_SECRET` vacío o de menos de 32 caracteres. |
| El navegador dice «CORS» | El frontend no corre en `http://localhost:5173`: agrega su dirección a `CORS_ORIGENES`. |
| Tildes raras (`Ã±`) al usar `psql` en Windows | Los `.sql` ya fijan UTF-8; usa `inicializar_bd` o un `psql` reciente. |
| `inicializar_bd` falla con datos demo en producción | Es a propósito: usa `--solo-esquema`, o `--forzar-demo` solo en una beta. |

## 9. Desplegar en internet
La guía de producción (Neon + Render + Vercel) está en [`DESPLIEGUE.md`](DESPLIEGUE.md).
