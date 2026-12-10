"""Prueba manual automatizada de T3-10: guardado transaccional de variantes e ingredientes.

Recorre PUT /admin/productos/{id} contra la API que tengas corriendo y muestra ✔ / ✘ en cada paso.
Crea un producto de prueba con nombre único y lo borra al final. No crea ingredientes nuevos
(los intentos de crear uno van en guardados que DEBEN fallar, y se comprueba que no quedó).

Uso (con la API levantada en otra terminal: uvicorn app.main:app --reload):

    cd backend
    source .venv/Scripts/activate
    python -m scripts.probar_api_t310                  # API en http://127.0.0.1:8000
    python -m scripts.probar_api_t310 http://127.0.0.1:8001/api/v1

Necesita las cuentas demo y el esquema con T3-10 (python -m scripts.inicializar_bd).
"""
import sys
import time

import httpx

from scripts.probar_api_admin import ADMIN, EMPLEADO, login, mensaje, paso, resultados

BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:8000/api/v1"


def formulario(producto: dict) -> dict:
    """El cuerpo que enviaría «Guardar cambios» para `producto` (de GET /admin/productos/{id})."""
    return {
        "categoria_id": producto["categoria"]["id"],
        "nombre": producto["nombre"],
        "descripcion": producto["descripcion"],
        "ingredientes": [i["id"] for i in producto["ingredientes"]],
        "variantes": [{"id": v["id"], "nombre": v["nombre"], "diametro_cm": v["diametro_cm"],
                       "precio_adicional": v["precio_adicional"], "activo": v["activo"]}
                      for v in producto["variantes"]],
    }


def precios(producto: dict) -> dict:
    return {v["nombre"]: v["precio_total"] for v in producto.get("variantes", [])}


def main() -> int:
    print(f"\nProbando el guardado transaccional de variantes e ingredientes (T3-10) en {BASE}\n")
    c = httpx.Client(base_url=BASE, timeout=15)
    try:
        c.get("/salud")
    except httpx.ConnectError:
        print(" ✘ La API no responde. Levántala en otra terminal con: uvicorn app.main:app --reload")
        return 1

    admin, empleado = login(c, *ADMIN), login(c, *EMPLEADO)
    marca = int(time.time())
    fantasma = f"Ingrediente fantasma {marca}"
    ingredientes = c.get("/admin/ingredientes", headers=admin).json()
    nombres_ing = lambda: {i["nombre"] for i in c.get("/admin/ingredientes", headers=admin).json()}  # noqa: E731
    pid = None
    try:
        print("── Preparación")
        r = c.post("/admin/productos", headers=admin, json={
            "categoria_id": 1, "nombre": f"Prueba T3-10 {marca}", "precio_base": 30000,
            "ingredientes": [ingredientes[0]["id"]],
            "variantes": [{"nombre": "Personal", "diametro_cm": 25, "precio_adicional": -10000},
                          {"nombre": "Mediana", "diametro_cm": 33, "precio_adicional": 0},
                          {"nombre": "Familiar", "diametro_cm": 40, "precio_adicional": 15000}]})
        p = paso("Crear producto de prueba (3 tamaños)", r, 201)
        pid = p.get("id")
        if pid is None:
            return 1
        url = f"/admin/productos/{pid}"

        print("── Permisos")
        paso("PUT sin sesión → 401", c.put(url, json=formulario(p)), 401)
        paso("PUT como empleado → 403", c.put(url, json=formulario(p), headers=empleado), 403)

        print("── Guardar el formulario completo (una sola transacción)")
        cuerpo = formulario(p)
        cuerpo["descripcion"] = "Guardada con T3-10."
        cuerpo["variantes"] = [v for v in cuerpo["variantes"] if v["nombre"] != "Personal"]   # quitar
        for v in cuerpo["variantes"]:
            if v["nombre"] == "Familiar":                                                   # precio final
                v.pop("precio_adicional")
                v["precio"] = 47000
        cuerpo["variantes"].append({"nombre": "Gigante", "diametro_cm": 50, "precio": 59000})  # nueva
        repetido = {"nombre": ingredientes[1]["nombre"].upper()}                            # ya existe
        cuerpo["ingredientes"] = [ingredientes[0]["id"], repetido]
        total_ing = len(ingredientes)
        r = c.put(url, json=cuerpo, headers=admin)
        p = paso("Quitar Personal, cambiar Familiar, añadir Gigante e ingredientes", r, 200,
                 precios(r.json() if r.status_code == 200 else {}) ==
                 {"Mediana": 30000, "Familiar": 47000, "Gigante": 59000},
                 "Mediana 30000 · Familiar 47000 · Gigante 59000")
        print(f"     variantes {precios(p)} · ingredientes {[i['nombre'] for i in p.get('ingredientes', [])]}")
        paso(f"«{repetido['nombre']}» se reutilizó (no se duplicó)", r, 200,
             len(c.get("/admin/ingredientes", headers=admin).json()) == total_ing)
        r = c.get(f"/productos/{pid}")
        paso("La carta pública ya muestra la Gigante", r, 200, 59000 in precios(r.json()).values())

        cuerpo = formulario(p)
        a, b = cuerpo["variantes"][0], cuerpo["variantes"][1]
        a["nombre"], b["nombre"] = b["nombre"], a["nombre"]
        r = c.put(url, json=cuerpo, headers=admin)
        paso("Intercambiar nombres de dos tamaños", r, 200)
        p = c.put(url, json=formulario(p), headers=admin).json()        # se deja como estaba

        print("── Todo o nada: si algo falla no se guarda NADA")
        antes = c.get(url, headers=admin).json()
        cuerpo = formulario(antes)
        cuerpo["descripcion"] = "NO debe guardarse."
        cuerpo["ingredientes"].append({"nombre": fantasma})
        cuerpo["variantes"][0]["precio_adicional"] = -antes["precio_base"]                    # precio 0
        r = c.put(url, json=cuerpo, headers=admin)
        paso("Una variante en precio 0 → 422", r, 422)
        print(f"     mensaje: {mensaje(r.json())}")
        paso("…el producto quedó idéntico", r, 422, c.get(url, headers=admin).json() == antes)
        paso("…y el ingrediente nuevo no se creó", r, 422, fantasma not in nombres_ing())

        cuerpo = formulario(antes)
        otro = next(x for x in c.get("/admin/productos", headers=admin).json() if x["id"] != pid)
        cuerpo["variantes"][0]["id"] = otro["variantes"][0]["id"]
        paso(f"Usar una variante de «{otro['nombre']}» → 422", c.put(url, json=cuerpo, headers=admin), 422)

        cuerpo = formulario(antes)
        cuerpo["variantes"][0]["precio"] = 1000
        paso("Enviar precio y precio_adicional a la vez → 422", c.put(url, json=cuerpo, headers=admin), 422)

        vendido = next((x for x in c.get("/admin/productos", headers=admin).json() if x["tiene_pedidos"]), None)
        if vendido:
            vurl = f"/admin/productos/{vendido['id']}"
            cuerpo = formulario(vendido)
            con_pedidos = next(v for v in vendido["variantes"] if v["tiene_pedidos"])
            cuerpo["variantes"] = [v for v in cuerpo["variantes"] if v["id"] != con_pedidos["id"]]
            cuerpo["descripcion"] = "NO debe guardarse."
            cuerpo["ingredientes"].append({"nombre": fantasma})
            r = c.put(vurl, json=cuerpo, headers=admin)
            paso(f"Quitar «{vendido['nombre']} {con_pedidos['nombre']}» (tiene pedidos) → 409", r, 409)
            print(f"     mensaje: {mensaje(r.json())}")
            paso("…el producto quedó idéntico", r, 409, c.get(vurl, headers=admin).json() == vendido)
            paso("…y el ingrediente nuevo no se creó", r, 409, fantasma not in nombres_ing())

        print("── Lo que no se envía se conserva")
        c.patch(url, json={"activo": False}, headers=admin)
        r = c.put(url, json=formulario(c.get(url, headers=admin).json()), headers=admin)
        paso("Guardar sin «activo» no reactiva el producto", r, 200, r.json().get("activo") is False)

        print("── Limpieza")
        r = c.delete(url, headers=admin)
        paso("Eliminar el producto de prueba → 204", r, 204)
        if r.status_code == 204:
            pid = None
    finally:
        if pid is not None:  # si algo falló a mitad, no dejar basura
            c.delete(f"/admin/productos/{pid}", headers=admin)

    total, ok = len(resultados), sum(resultados)
    print(f"\nResultado: {ok}/{total} pasos correctos" + ("  ✔ TODO BIEN" if ok == total else "  ✘ REVISAR LOS ✘"))
    return 0 if ok == total else 1


if __name__ == "__main__":
    sys.exit(main())
