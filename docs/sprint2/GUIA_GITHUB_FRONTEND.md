# Cómo subir el frontend del Sprint 2 a `develop` (Luis y Julián)

Repositorio: <https://github.com/PizzaSmart/pizzasmart> · rama de trabajo: **`develop`** (carpetas `backend`, `database`, `diseno`, `docs`, `frontend`). El diseño T2-01 a T2-04 ya lo subieron Jaime y Andrés Felipe; no se toca.

El frontend viene en **dos paquetes sin archivos repetidos**; cada uno copia solo los suyos y hace el commit de sus tareas:

| Paquete | Persona | Tareas |
|---------|---------|--------|
| `1-luis-valencia` | luisvalencia14 | T2-05, T2-06, T2-15, T2-17 |
| `2-julian` | JulianL666 | T2-07, T2-08, T2-16, T2-21 |

Cada paquete: `LEEME.md`, carpeta `archivos/` (misma estructura que el repo, se copia sobre la raíz) y `ELIMINAR.txt`.

---
## 1. Bloqueos: qué necesitan de otros equipos y a quién escribirle

Una tarea bloqueada **no se mergea ni se mueve a Hecho** hasta que su bloqueo esté en `develop`. Mientras tanto sí pueden **preparar la rama y abrir el PR como borrador** (*Draft pull request*), para que lo vayan revisando.

| Tarea | Persona | Bloqueada por | A quién escribirle | Qué pedirle |
|-------|---------|---------------|--------------------|-------------|
| T2-05 (carrito) | Luis | — | — | Nada, se puede cerrar ya |
| T2-16 (cabecera y pie) | Julián | — | — | Nada, se puede cerrar ya |
| T2-15 (Inicio) | Luis | T2-16 | **Julián** (frontend) | Que su PR con la cabecera y el pie esté abierto/mergeado |
| T2-17 (Menú por categoría) | Luis | T2-16 y **T2-18** | Julián y **lealdidier2018-blip** | Que T2-18 (`precio_desde` en la lista de productos) esté en `develop` |
| T2-06 (checkout) | Luis | **T2-11** | **lealdidier2018-blip** | Que `POST /pedidos` esté en `develop` (y T2-09, de Andresbiz, que lo desbloquea a él) |
| T2-07 (login y sesión) | Julián | **T2-13** | **chaparr005** | Que JWT y roles estén en `develop` (a él lo desbloquea T2-12, de lealdidier2018-blip) |
| T2-08 (comprobante y error de precio) | Julián | T2-06 | **Luis** (frontend) | Que su PR del checkout esté mergeado |
| T2-21 (desplegar frontend) | Julián | T2-17, T2-15 y **T2-20** | Luis y **Andresbiz** | Que el backend y la base de datos de la beta estén desplegados (a él lo desbloquean T2-19 de chaparr005 y T2-18 de lealdidier2018-blip) |

**Mensajes listos para copiar**

> **A lealdidier2018-blip** — Hola, el frontend del Sprint 2 ya está listo y solo espera tu parte para poder subirlo: necesitamos en `develop` **T2-11 (`POST /pedidos`)** para cerrar T2-06 y **T2-18 (`precio_desde` en `GET /productos`)** para T2-17. El formato acordado está en `docs/sprint2/CONTRATO_API_SPRINT2.md`. ¿Para cuándo lo suben? Avísanos apenas esté mergeado.

> **A chaparr005** — Hola, para cerrar T2-07 (login y sesión) necesitamos en `develop` **T2-13 (JWT y roles)**. Contrato: `POST /auth/login` y `POST /auth/registro` según `docs/sprint2/CONTRATO_API_SPRINT2.md`. Avísanos cuando esté mergeado y lo probamos juntos.

> **A Andresbiz** — Hola, T2-21 (desplegar el frontend) depende de **T2-20 (backend y base de datos de la beta)**. Cuando esté desplegado, pásanos la URL de la API (`https://…/api/v1`) para ponerla en `VITE_API_URL`, y recibe de nosotros la URL del frontend para `CORS_ORIGENES`.

> **De Luis a Julián (y al revés)** — Mi PR está abierto: [enlace]. Necesito que el tuyo (cabecera/pie, T2-16) esté abierto para cerrar T2-15 y T2-17. Y tú necesitas el mío (checkout, T2-06) mergeado para cerrar T2-08.

**Cómo comprobar que un bloqueo ya entró a `develop`**
```bash
git checkout develop && git pull origin develop
git log --oneline -15          # busca el commit con el código de la tarea (por ejemplo «T2-11»)
```
y, con el backend levantado, revisa que el endpoint aparezca en `http://localhost:8000/docs` (`POST /pedidos`, `POST /auth/login`) y que `GET /productos` devuelva `precio_desde`.

**Orden de entrada a `develop`** (el código de los dos paquetes se necesita entre sí, así que los dos PR se mergean **el mismo día, uno detrás del otro**):
1. Preparar ramas y abrir ambos PR como borrador (ahora).
2. Con **T2-11, T2-13 y T2-18 en `develop`**: marcar ambos PR como *Ready for review*, que los revise el otro, y mergear **primero Luis y luego Julián**.
3. Probar `develop` completo (sección 4) y mover T2-05…T2-08, T2-15, T2-16 y T2-17 a Hecho.
4. Cuando Andresbiz termine T2-20: desplegar (T2-21).

---
## 2. Luis — pasos
```bash
git clone https://github.com/PizzaSmart/pizzasmart.git && cd pizzasmart      # si ya lo tienes: git fetch --all
git config user.name "Tu Nombre" && git config user.email "correo-de-tu-cuenta-de-GitHub"
git checkout develop && git pull origin develop
git checkout -b feature/T2-05-carrito-checkout

cp -r /ruta/a/1-luis-valencia/archivos/. .          # Windows: xcopy /E /Y "C:\ruta\1-luis-valencia\archivos\*" .
git rm -f frontend/postcss.config.js frontend/tailwind.config.js frontend/src/index.css

git status                                           # solo deben aparecer tus archivos (nada de node_modules, dist ni .env)
git add -A
git commit -m "feat(frontend): carrito, checkout, inicio y menu por categoria segun mockup V6 (T2-05, T2-06, T2-15, T2-17)"
git push -u origin feature/T2-05-carrito-checkout
```
En GitHub: **Compare & pull request** → base **`develop`** → en el botón verde elige **Create draft pull request**. Cuando los bloqueos de la sección 1 estén en `develop`: **Ready for review**.

## 3. Julián — pasos
```bash
git clone https://github.com/PizzaSmart/pizzasmart.git && cd pizzasmart      # si ya lo tienes: git fetch --all
git config user.name "Tu Nombre" && git config user.email "correo-de-tu-cuenta-de-GitHub"
git checkout develop && git pull origin develop
git checkout -b feature/T2-07-login-sesion

cp -r /ruta/a/2-julian/archivos/. .                  # Windows: xcopy /E /Y "C:\ruta\2-julian\archivos\*" .

git status
git add -A
git commit -m "feat(frontend): login, sesion, rutas protegidas, comprobante, cabecera y pie, config de despliegue (T2-07, T2-08, T2-16, T2-21)"
git push -u origin feature/T2-07-login-sesion
```
PR con base **`develop`**, también como borrador hasta que entren T2-11, T2-13 y T2-18 y esté el PR de Luis. (Si el equipo prefiere empujar directo a `develop` sin ramas, es lo mismo con `git push origin develop`, pero solo cuando se cumplan los bloqueos.)

## 4. Probar `develop` con los dos adentro
```bash
git checkout develop && git pull
cd frontend && npm install && npm test && npm run build
npm run dev:demo         # sin backend (API simulada)
npm run dev              # con el backend real: crear frontend/.env con VITE_API_URL=http://localhost:8000/api/v1
```
Pruebas CP-04 a CP-07 en `docs/sprint2/PRUEBAS_FRONTEND_SPRINT2.md`. Si algo no coincide con el backend real, el ajuste está en `frontend/src/api/` (`auth.js`, `pedidos.js`, `cliente.js`): manden el error.

## 5. Problemas comunes
| Síntoma | Solución |
|---------|----------|
| `git status` muestra cambios que no son tuyos | Copiaste el paquete equivocado: `git restore .` y `git clean -fd`, y vuelve a copiar |
| «nothing to commit» | Ya estaban esos archivos en tu rama; verifica que partiste de `develop` actualizado y que copiaste `archivos/` |
| Conflicto al hacer pull/merge en `frontend/` | No resuelvas a ciegas: avisen en el grupo, alguien pudo cambiar el mismo archivo en `develop` |
| `rejected … non-fast-forward` | `git pull --rebase origin <tu-rama>` y `git push` |
| Se coló `node_modules` o `.env` | `git rm -r --cached frontend/node_modules` / `git rm --cached frontend/.env` (el `.gitignore` de Luis ya los excluye) |

## 6. Despliegue de la beta (T2-21, Julián, después de T2-20)
Vercel → *Add New Project* → repo `PizzaSmart/pizzasmart` → **Root Directory** `frontend` → variable `VITE_API_URL=https://<backend>/api/v1` → Deploy. Luego pasar la URL de Vercel a Andresbiz para `CORS_ORIGENES` y probar con `PRUEBAS_FRONTEND_SPRINT2.md`.
