# Contrato API · Estimación de envío por dirección (T4-28)

Prefijo `/api/v1`. Errores con la forma estándar `{"error": {"codigo", "mensaje", "detalles": []}}`.

## `POST /envio/estimar` — público (sin sesión)
Recibe una dirección, la geocodifica, mide la distancia al local y devuelve la zona y el costo.

Solo se entrega en **Pamplona, Norte de Santander**: el servidor agrega la ciudad a la búsqueda, la limita a la caja de
Pamplona y rechaza lo que el buscador ubique en otro municipio o sea demasiado general (solo «Pamplona», sin calle ni barrio).

Petición:
```json
{"direccion": "Calle 6 # 5-23"}
```
Opcionales: `ciudad` (si no es Pamplona → 422 `FUERA_DE_CIUDAD`) y, **juntos**, `latitud` y `longitud` con el punto que el cliente
marcó en el mapa: entonces no se busca la dirección, solo se comprueba que el punto esté en Pamplona y se calcula la distancia.
`direccion`: de 5 a 200 caracteres (se conserva como texto del pedido). Cualquier otro campo → 422.

Respuesta 200:
```json
{"direccion_encontrada": "Calle 6, Pamplona, Norte de Santander, Colombia",
 "distancia_km": "1.4",
 "zona": {"id": 1, "nombre": "Zona cercana", "precio": "5000.00"},
 "costo_envio": "5000.00",
 "latitud": 7.3771, "longitud": -72.6492, "origen": "direccion"}
```
`latitud`/`longitud` son el punto usado (el frontend lo dibuja en el mapa para que el cliente lo confirme o lo mueva);
`origen` es `direccion` (lo encontró el buscador) o `mapa` (lo marcó el cliente).
El checkout envía luego `distancia_km` en `POST /pedidos`; el servidor vuelve a calcular la zona con la misma regla
(`km_min < km ≤ km_max`), así que el costo del pedido coincide con el estimado.

| Caso | Respuesta |
|---|---|
| Dirección que el proveedor no encuentra, o demasiado general (solo la ciudad) | 422 `DIRECCION_NO_ENCONTRADA` (el mensaje explica cuál) |
| Dirección, ciudad o punto que no están en Pamplona | 422 `FUERA_DE_CIUDAD` |
| Distancia mayor que la última zona activa | 422 `FUERA_DE_COBERTURA` (el mensaje trae la cobertura máxima) |
| Proveedor caído, lento (timeout) o con respuesta rara; o local sin configurar | 503 `SERVICIO_NO_DISPONIBLE` con `detalles: [{"campo": "direccion", "mensaje": "usar_mapa"}]` (el cliente marca su casa en el mapa) |
| Cuerpo inválido (incluye enviar solo `latitud` o solo `longitud`) | 422 `DATOS_INVALIDOS` |

El cliente **nunca elige una tarifa**: la zona y el costo salen siempre de la distancia calculada por el servidor.

## Ubicación del local — solo `ADMIN`
| Ruta | Qué hace |
|---|---|
| `GET /admin/envio/local` | `{nombre, direccion, latitud, longitud}` · 404 si aún no hay ubicación |
| `PUT /admin/envio/local` | guarda la ubicación; el punto debe estar en Pamplona (422 `DATOS_INVALIDOS`, campo `latitud`) |
| `POST /admin/envio/local/buscar` | `{direccion}` → `{texto, latitud, longitud}`; mismas reglas de Pamplona que el cliente |

Sin sesión → 401; cliente o empleado → 403. El local nuevo es el origen de las distancias desde la siguiente consulta.

## Cómo se calcula
1. Ubicación del local: tabla `configuracion_local` (T4-25).
2. Geocodificación: Nominatim (OpenStreetMap), sin clave, con `bounded=1` dentro de la caja de Pamplona (`ENVIO_CAJA`) y con los detalles de la dirección para comprobar municipio y departamento.
3. Distancia: línea recta (Haversine) × `ENVIO_FACTOR_RUTA` (1,3 por defecto, aproxima la ruta por calles), con 1 decimal.
4. Zona: la zona **activa** que cubre esa distancia.

## Configuración (variables de entorno opcionales; ninguna es secreta)
`GEOCODER_URL`, `GEOCODER_USER_AGENT`, `GEOCODER_TIMEOUT` (4 s), `ENVIO_FACTOR_RUTA` (1.3), `ENVIO_CACHE_SEGUNDOS` (86400), `ENVIO_CIUDAD` (Pamplona), `ENVIO_DEPARTAMENTO` (Norte de Santander), `ENVIO_CAJA` (`7.25,7.50,-72.80,-72.50`: lat_min,lat_max,lon_min,lon_max).

**Límite conocido:** OpenStreetMap conoce las calles y barrios de Pamplona, pero casi nunca el número exacto de cada casa; por eso se garantiza que el punto está en Pamplona y que el cliente lo confirmó en el mapa, no que exista esa puerta. Además `POST /pedidos` aún recibe `distancia_km` del cliente (como en el Sprint 3); atar el pedido al punto es una mejora pendiente.

## Caché y límites
Las direcciones repetidas (sin distinguir mayúsculas, tildes ni signos) se resuelven de la caché en memoria durante
24 h, incluidas las «no encontradas». Los fallos del proveedor no se guardan. Nominatim pide máximo 1 consulta por
segundo y un `User-Agent` propio: para producción real conviene un proveedor con contrato o un servidor propio.
