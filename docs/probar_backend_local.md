# Probar T2-11, T2-12 y T2-13 en local (con la base real)

## 1. Base de datos y API
```bash
docker compose up -d db                       # PostgreSQL con el esquema
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env        # en .env: DATABASE_URL=postgresql://pizzasmart:pizzasmart@localhost:5432/pizzasmart
                            #          JWT_SECRET=<python -c "import secrets; print(secrets.token_urlsafe(48))">
python -m scripts.inicializar_bd              # cuentas demo (cliente/empleado/admin) + datos del mockup V6
uvicorn app.main:app --reload
```
Sin Docker: crea la base vacía a mano y ejecuta el mismo `python -m scripts.inicializar_bd`.
Orden obligatorio (lo hace el script): esquema → cuentas demo → `datos_demo.sql`.

## 2. Pruebas automáticas (incluyen la BD real)
```bash
export TEST_DATABASE_URL="postgresql://pizzasmart:pizzasmart@localhost:5432/pizzasmart"
export JWT_SECRET="clave-de-pruebas-de-mas-de-32-caracteres-xxxxx"
pytest -v
psql "$TEST_DATABASE_URL" -f ../database/pruebas/integridad_pedidos.sql   # casos T10-xx de Andresbiz
```

## 3. Prueba manual con curl (T2-12 / T2-13 / T2-11)
```bash
API=http://localhost:8000/api/v1
# T2-12/13 · login → token
TOKEN=$(curl -s $API/auth/login -H "Content-Type: application/json" \
  -d '{"email":"cliente@pizzasmart.co","password":"Cliente123*"}' | python -c "import sys,json; print(json.load(sys.stdin)['access_token'])")
# 401: clave mala (mismo mensaje que correo inexistente)
curl -i $API/auth/login -H "Content-Type: application/json" -d '{"email":"cliente@pizzasmart.co","password":"mala"}'
# T2-13 · sin token → 401, con token de empleado → 403
curl -i -X POST $API/pedidos -H "Content-Type: application/json" -d '{}'
# T2-18 · precio desde (Pamplona = 28900)
curl -s $API/productos | python -m json.tool | grep -A1 precio_desde | head
# T2-11 · pedido válido → 201 (2 Margarita Mediana + envío 7.500 = 73.300)
curl -s -X POST $API/pedidos -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{
 "nombre_cliente":"Camila Rojas","telefono_cliente":"3005550198","direccion_envio":"Calle 106 # 18A-32",
 "tipo_entrega":"DOMICILIO","distancia_km":5,"metodo_pago":"Tarjeta","costo_envio":7500,"total_esperado":73300,
 "items":[{"producto_id":4,"variante_id":11,"cantidad":2,"precio_unitario":32900}]}' | python -m json.tool
# T2-11 · precio cambiado → 409 PRECIO_CAMBIADO (total_esperado mal)
# T2-11 · cantidad 11 → 422 · Navarra (producto 2, variante 5) → 404
```
Guardar la salida como evidencia en `docs/evidencias/sprint2/`.
