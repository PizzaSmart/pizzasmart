"""Prueba manual automatizada de la API de administración de productos (T3-09).

Recorre los endpoints /admin contra la API que tengas corriendo y muestra ✔ / ✘ en cada paso.
No toca los productos existentes: crea uno de prueba con nombre único y lo borra al final.

Uso (con la API levantada en otra terminal: uvicorn app.main:app --reload):

    cd backend
    source .venv/Scripts/activate
    python -m scripts.probar_api_admin                 # API en http://127.0.0.1:8000
    python -m scripts.probar_api_admin http://127.0.0.1:8001/api/v1

Necesita las cuentas demo (python -m scripts.inicializar_bd).
"""
import sys
import time

import httpx

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:8000/api/v1"
ADMIN = ("admin@pizzasmart.co", "Admin123*")
EMPLEADO = ("empleado@pizzasmart.co", "Empleado123*")

resultados: list[bool] = []


def paso(nombre: str, r: httpx.Response, esperado: int, extra: bool = True, detalle: str = "") -> dict:
    """Imprime ✔ si el código HTTP es el esperado y la comprobación extra es verdadera."""
    ok = r.status_code == esperado and extra
    resultados.append(ok)
    marca = "✔" if ok else "✘"
    print(f" {marca} {nombre:<62} esperado {esperado} · obtenido {r.status_code}")
    try:
        cuerpo = r.json() if r.content else {}
    except ValueError:
        cuerpo = {}
    if not ok:
        print(f"     ↳ respuesta: {r.text[:400]}")
        if detalle:
            print(f"     ↳ se esperaba: {detalle}")
    return cuerpo if isinstance(cuerpo, dict) else {"lista": cuerpo}


def mensaje(cuerpo: dict) -> str:
    return (cuerpo.get("error") or {}).get("mensaje", "")


def login(c: httpx.Client, email: str, clave: str) -> dict:
    r = c.post("/auth/login", json={"email": email, "password": clave})
    if r.status_code != 200:
        print(f" ✘ No se pudo iniciar sesión con {email} ({r.status_code}): {r.text[:200]}")
        print("   ¿Ejecutaste python -m scripts.inicializar_bd?")
        sys.exit(1)
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def main() -> int:
    print(f"\nProbando la API de administración de productos (T3-09) en {BASE}\n")
    c = httpx.Client(base_url=BASE, timeout=15)
    try:
        c.get("/salud")
    except httpx.ConnectError:
        print(" ✘ La API no responde. Levántala en otra terminal con: uvicorn app.main:app --reload")
        return 1

    admin, empleado = login(c, *ADMIN), login(c, *EMPLEADO)
    nombre = f"Prueba T3-09 {int(time.time())}"
    pid = None
    try:
        print("── Permisos")
        paso("Sin sesión → 401", c.get("/admin/productos"), 401)
        paso("Empleado → 403", c.get("/admin/productos", headers=empleado), 403)

        print("── Listado del panel")
        r = c.get("/admin/productos", headers=admin)
        lista = paso("Admin lista todos los productos", r, 200).get("lista", [])
        print(f"     {len(lista)} productos: {', '.join(p['nombre'] for p in lista)}")
        r = c.get("/admin/productos", params={"activo": "false"}, headers=admin)
        paso("Filtro activo=false (solo inactivos)", r, 200,
             all(not p["activo"] for p in r.json()) if r.status_code == 200 else False)

        print("── Crear producto")
        nuevo = {"categoria_id": 3, "nombre": nombre, "precio_base": 37900, "ingredientes": [2],
                 "variantes": [{"nombre": "Personal", "diametro_cm": 25, "precio_adicional": -10000},
                               {"nombre": "Mediana", "diametro_cm": 33}]}
        r = c.post("/admin/productos", json=nuevo, headers=admin)
        p = paso(f"Crear «{nombre}»", r, 201,
                 r.status_code == 201 and r.json()["precio_desde"] == 27900, "precio_desde 27900")
        pid = p.get("id")
        if pid is None:
            print("\n No se pudo crear el producto de prueba; se detiene aquí.")
            return 1
        print(f"     id {pid} · variantes {[(v['nombre'], v['precio_total']) for v in p['variantes']]}")
        r = c.get(f"/productos/{pid}")
        paso("Aparece en la carta pública", r, 200)
        r = c.post("/admin/productos", json=nuevo | {"nombre": nombre.upper()}, headers=admin)
        paso("Nombre repetido (otras mayúsculas) → 409", r, 409)
        r = c.post("/admin/productos", json=nuevo | {"nombre": nombre + " B", "precio_base": 0}, headers=admin)
        paso("Precio base 0 → 422", r, 422)
        r = c.post("/admin/productos", json=nuevo | {"nombre": nombre + " B", "categoria_id": 999}, headers=admin)
        paso("Categoría inexistente → 422", r, 422)

        print("── Editar producto")
        r = c.patch(f"/admin/productos/{pid}", json={"precio_base": 10000}, headers=admin)
        cuerpo = paso("Precio base que deja la Personal en 0 → 422", r, 422)
        print(f"     mensaje: {mensaje(cuerpo)}")
        paso("Nombre null → 422", c.patch(f"/admin/productos/{pid}", json={"nombre": None}, headers=admin), 422)
        paso("Cuerpo vacío → 422", c.patch(f"/admin/productos/{pid}", json={}, headers=admin), 422)
        r = c.patch(f"/admin/productos/{pid}", json={"precio_base": 39900, "descripcion": "Editada"}, headers=admin)
        totales = [v["precio_total"] for v in r.json()["variantes"]] if r.status_code == 200 else None
        paso("Subir precio base a 39900", r, 200, totales == [29900, 39900], "totales [29900, 39900]")

        print("── Variantes")
        r = c.post(f"/admin/productos/{pid}/variantes", headers=admin,
                   json={"nombre": "Familiar", "diametro_cm": 40, "precio_adicional": 16000})
        fam = next((v for v in r.json().get("variantes", []) if v["nombre"] == "Familiar"), {}) if r.status_code == 201 else {}
        paso("Agregar variante Familiar", r, 201, fam.get("precio_total") == 55900, "precio_total 55900")
        r = c.post(f"/admin/productos/{pid}/variantes", json={"nombre": "MEDIANA"}, headers=admin)
        paso("Variante repetida (MEDIANA) → 422", r, 422)
        if fam:
            r = c.patch(f"/admin/productos/{pid}/variantes/{fam['id']}", json={"activo": False}, headers=admin)
            paso("Desactivar la Familiar", r, 200)
            publica = [v["nombre"] for v in c.get(f"/productos/{pid}").json().get("variantes", [])]
            paso("La Familiar inactiva no sale en la carta", r, 200, "Familiar" not in publica, f"carta: {publica}")
            r = c.delete(f"/admin/productos/{pid}/variantes/{fam['id']}", headers=admin)
            paso("Eliminar la Familiar", r, 200)
        r = c.patch(f"/admin/productos/{pid}/variantes/999999", json={"activo": False}, headers=admin)
        paso("Variante inexistente → 404", r, 404)

        print("── Activar / desactivar")
        paso("Desactivar producto", c.patch(f"/admin/productos/{pid}", json={"activo": False}, headers=admin), 200)
        paso("Carta pública ya no lo muestra → 404", c.get(f"/productos/{pid}"), 404)
        paso("Reactivar producto", c.patch(f"/admin/productos/{pid}", json={"activo": True}, headers=admin), 200)
        paso("Vuelve a la carta pública", c.get(f"/productos/{pid}"), 200)

        print("── Lo que tiene pedidos no se borra")
        vendido = next((p for p in lista if p["tiene_pedidos"]), None)
        if vendido:
            r = c.delete(f"/admin/productos/{vendido['id']}", headers=admin)
            paso(f"Borrar «{vendido['nombre']}» (tiene pedidos) → 409", r, 409)
            v = next((v for v in vendido["variantes"] if v["tiene_pedidos"]), None)
            if v:
                r = c.delete(f"/admin/productos/{vendido['id']}/variantes/{v['id']}", headers=admin)
                paso(f"Borrar su variante «{v['nombre']}» (tiene pedidos) → 409", r, 409)
        else:
            print("   (no hay productos con pedidos en la BD; se omite)")
        variantes = c.get(f"/admin/productos/{pid}", headers=admin).json()["variantes"]
        c.delete(f"/admin/productos/{pid}/variantes/{variantes[0]['id']}", headers=admin)
        r = c.delete(f"/admin/productos/{pid}/variantes/{variantes[-1]['id']}", headers=admin)
        paso("Borrar la única variante → 409", r, 409)

        print("── Limpieza")
        r = c.delete(f"/admin/productos/{pid}", headers=admin)
        paso("Eliminar el producto de prueba → 204", r, 204)
        if r.status_code == 204:
            pid = None
        paso("Ya no existe → 404", c.get(f"/admin/productos/{r.request.url.path.rsplit('/', 1)[-1]}", headers=admin), 404)
    finally:
        if pid is not None:  # si algo falló a mitad, no dejar basura
            c.delete(f"/admin/productos/{pid}", headers=admin)

    total, ok = len(resultados), sum(resultados)
    print(f"\nResultado: {ok}/{total} pasos correctos" + ("  ✔ TODO BIEN" if ok == total else "  ✘ REVISAR LOS ✘"))
    return 0 if ok == total else 1


if __name__ == "__main__":
    sys.exit(main())
