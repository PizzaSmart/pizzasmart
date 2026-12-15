# PizzaSmart

Aplicación web para una pizzería: catálogo, carrito, pedidos a domicilio con costo de envío por zona, panel interno para empleados y administrador, estadísticas y un asistente de recomendación (con IA opcional). Proyecto académico de 4 sprints.

## Sitio en línea

| Parte | Dirección |
|---|---|
| Aplicación (frontend) | https://pizzasmart-gold.vercel.app |
| API (backend) | https://pizzasmart-api.onrender.com/api/v1 |
| Documentación interactiva de la API | https://pizzasmart-api.onrender.com/docs |
| Comprobación de estado | https://pizzasmart-api.onrender.com/api/v1/salud |

> **Aviso:** el backend está en el plan gratuito de Render y se "duerme" tras unos 15 minutos sin uso. La primera visita puede tardar cerca de un minuto; después responde normal.

### Cuentas de prueba (datos de demostración)

| Rol | Correo | Contraseña |
|---|---|---|
| Cliente | `cliente@pizzasmart.co` | `Cliente123*` |
| Empleado | `empleado@pizzasmart.co` | `Empleado123*` |
| Administrador | `admin@pizzasmart.co` | `Admin123*` |

Son cuentas públicas de demostración. No guardan datos reales.

## Capturas de pantalla

### Inicio
![Página de inicio](docs/capturas/01-inicio.png)

### Menú y catálogo
![Menú de pizzas](docs/capturas/02-menu.png)

### Asistente de recomendación
![Asistente con IA](docs/capturas/03-asistente.png)

### Carrito y envío
![Carrito y cálculo de envío](docs/capturas/04-carrito.png)

### Panel de administración
![Panel de administración](docs/capturas/05-panel-admin.png)

### Tablero de pedidos (empleado)
![Tablero de pedidos](docs/capturas/06-tablero-empleado.png)

### Versión móvil
![Vista móvil](docs/capturas/07-movil.png)

## Tecnología

| Capa | Tecnología | Despliegue |
|---|---|---|
| Frontend | React 18 + Vite (pruebas con Vitest) | Vercel |
| Backend | Python 3.11 · FastAPI · psycopg 3 | Render |
| Base de datos | PostgreSQL 16 | Neon |
| IA del chat (opcional) | Gemini, API compatible con OpenAI | Variable `IA_API_KEY` en Render |

Roles: `CLIENTE`, `EMPLEADO`, `ADMIN`. Autenticación con JWT.

## Estructura del repositorio

```
backend/    API (FastAPI): app/, scripts/, tests/
frontend/   Cliente web (React + Vite)
database/   Esquema, datos demo, migraciones y consultas SQL
docs/       Documentación: instalación, despliegue, contratos de API, evidencias, proyecto
diseno/     Entregables de diseño (PDF)
docker-compose.yml   PostgreSQL local para desarrollo
```

El índice de la documentación está en [`docs/README.md`](docs/README.md).

## Probar en local

Requisitos: Git, Python 3.11 o superior, Node.js 18 o superior y PostgreSQL 14 o superior (o Docker).

```bash
git clone https://github.com/PizzaSmart/pizzasmart.git
cd pizzasmart
git checkout main
```

**1. Base de datos.** Con Docker (crea usuario, clave y base `pizzasmart`):

```bash
docker compose up -d db
```

Con PostgreSQL instalado: `createdb -U postgres pizzasmart`.

**2. API.**

```bash
cd backend
python -m venv .venv
source .venv/Scripts/activate        # Git Bash en Windows. En Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env                 # edita DATABASE_URL y JWT_SECRET (ver abajo)
python -m scripts.inicializar_bd     # crea tablas, cuentas demo y datos de demostración
uvicorn app.main:app --reload
```

En `backend/.env`:
- `DATABASE_URL`: con Docker, `postgresql://pizzasmart:pizzasmart@localhost:5432/pizzasmart`.
- `JWT_SECRET`: genera una con `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
- `IA_API_KEY`: opcional. Sin clave el chat funciona con reglas propias.

Comprueba en http://localhost:8000/api/v1/salud (debe responder `{"estado":"ok",...}`) y en http://localhost:8000/docs.

**3. Frontend** (en otra terminal).

```bash
cd frontend
npm ci
cp .env.example .env                 # VITE_API_URL=http://localhost:8000/api/v1
npm run dev
```

Abre http://localhost:5173. Para ver el frontend sin backend: `npm run dev:demo`.

**4. Pruebas automáticas.**

```bash
# Frontend
cd frontend && npm test

# Backend (usa una base vacía solo para pruebas)
cd backend
export TEST_DATABASE_URL="postgresql://USUARIO:CLAVE@localhost:5432/pizzasmart_test"
export JWT_SECRET="clave-de-pruebas-de-mas-de-32-caracteres-xxxxx"
pytest
```

Más detalle y solución de problemas comunes: [`docs/INSTALACION.md`](docs/INSTALACION.md).

## Despliegue

El despliegue se hace desde la rama `main`:

1. **Neon**: base PostgreSQL. Las tablas y los datos demo se cargan una vez con `python -m scripts.inicializar_bd --forzar-demo`.
2. **Render**: servicio web de Python con carpeta raíz `backend` y las variables de entorno (`DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGENES`, `APP_ENTORNO`, `IA_API_KEY`).
3. **Vercel**: proyecto con carpeta raíz `frontend` y la variable `VITE_API_URL` apuntando a la API de Render.

Cada `push` a `main` vuelve a desplegar Render y Vercel automáticamente. La guía paso a paso, con la lista de variables y los problemas comunes, está en [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md).

**Nunca subas claves, contraseñas ni archivos `.env` al repositorio.** Se configuran solo en los paneles de Render, Neon y Vercel.

## Flujo de trabajo del equipo

- `main`: versión estable y desplegada. Se actualiza por pull request desde `develop`, con la comprobación `pruebas` en verde.
- `develop`: integración del trabajo del sprint.
- Cada tarea se identifica como `T4-xx` en el mensaje del commit y tiene su issue en GitHub.

## Documentación del proyecto

Los documentos de requisitos (SRS, PRD, TRD), historias de usuario, tareas por sprint, plan Scrum, flujos, modelo de datos y diagramas están en [`docs/proyecto/`](docs/proyecto/LEEME_PRIMERO.md).
