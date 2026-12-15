# T4-27 · Flujo de dirección y distancia en el checkout

Responsable: Jaime Sajonero (UX) · Revisan: Luis (frontend) y Chaparro (backend) · Issue #126
Lo implementa T4-29 (`CartDrawer.jsx`) y lo alimenta `POST /envio/estimar` (T4-28, ver `docs/contratos/api_sprint4_estimar.md`).

## Reglas del flujo
- Solo aplica a **Domicilio**. En **Recoger** no hay campo de dirección ni cálculo y el envío es «Gratis».
- El cálculo empieza solo, 800 ms después de que la persona deja de escribir y con al menos 5 caracteres. También hay
  un botón **Calcular envío** (por si quiere forzarlo o ya escribió la dirección antes).
- Cada cambio de la dirección cancela el cálculo anterior: nunca se muestra un resultado de una dirección vieja.
- Mientras se calcula, **Pagar ahora** queda desactivado (el total todavía no es definitivo).
- Solo se entrega en **Pamplona**. Siempre existe una salida: **marcar la casa en el mapa** (el servidor calcula distancia y costo con ese punto) o **recoger en el local**. El cliente nunca elige una tarifa.
- Los textos hablan de «tu dirección» y «tu envío»; nunca muestran códigos técnicos (`422`, `FUERA_DE_COBERTURA`).
- Cada estado vive en una región `aria-live="polite"` para que un lector de pantalla lo anuncie; el color nunca es
  la única señal (siempre hay un título en texto).

## Estados
| # | Estado | Cuándo | Texto |
|---|---|---|---|
| 1 | **Escribiendo** | Campo vacío o con menos de 5 caracteres, o mientras escribe | Ayuda bajo el campo: «Escribe calle, número y barrio. Calculamos tu envío al terminar.» Envío en el resumen: «Se calcula con tu dirección» |
| 2 | **Calculando** | Petición en curso | «Calculando tu envío…» (con indicador giratorio). Resumen: «Envío: calculando…» |
| 3 | **Resultado** | Respuesta 200 | Título: «Estás a 1,4 km · Zona cercana». Línea: «Envío $5.000». Pie: «Dirección encontrada: …». Debajo, el mapa con el pin: si no es su casa, el cliente lo arrastra |
| 4 | **Fuera de cobertura** | 422 `FUERA_DE_COBERTURA` | Título: «Tu dirección queda fuera de nuestra cobertura». Detalle: «Estás a 17,3 km y llegamos hasta 15 km.» Acción: **Recoger en el local** (cambia a Recoger). Pagar desactivado |
| 5 | **Dirección no encontrada** | 422 `DIRECCION_NO_ENCONTRADA` | Título: «No encontramos esa dirección». Detalle: el motivo que da el servidor (por ejemplo «Esa dirección es muy general») o «Revisa la calle, el número o el barrio, o marca tu casa en el mapa.» |
| 6 | **Servicio no disponible** | 503, tiempo agotado o sin red | Título: «No pudimos calcular la distancia ahora». Detalle: «Marca tu casa en el mapa y seguimos.» Se muestra el mapa para marcar el punto |
| 7 | **Punto en el mapa** | Desde el estado 3, 5 o 6 | Mapa de Pamplona con un pin: «Toca el mapa o arrastra el pin hasta tu casa.» Al mover el pin, el servidor calcula la distancia y el costo. El cliente nunca elige una tarifa |
| 8 | **Otra ciudad** | La dirección no es de Pamplona | Título: «Solo entregamos en Pamplona». Detalle: «Esa dirección no está en Pamplona. Revísala o marca tu casa en el mapa.» |

## Wireframes (checkout, paso «01 · ENTREGA»)

Estado 1 · Escribiendo
```
┌ ¿Cómo lo recibes? ────────────────────────────┐
│ [ Domicilio ✓ ]  [ Recoger ]                   │
│ Dirección                                      │
│ [ Calle 106 # 18A–32_______________ ]          │
│ Escribe calle, número y barrio. Calculamos     │
│ tu envío al terminar.   [ Calcular envío ]     │
└────────────────────────────────────────────────┘
```
Estado 2 · Calculando
```
│ [ Calle 106 # 18A–32, Pamplona_____ ]          │
│ ◌ Calculando tu envío…                         │
```
Estado 3 · Resultado
```
│ [ Calle 106 # 18A–32, Pamplona_____ ]          │
│ ┌────────────────────────────────────────────┐ │
│ │ Estás a 1,4 km · Zona cercana              │ │
│ │ Envío $5.000                               │ │
│ │ Dirección encontrada: Calle 106, Pamplona  │ │
│ │ ¿No es tu dirección? Elegir mi zona        │ │
│ └────────────────────────────────────────────┘ │
```
Estado 4 · Fuera de cobertura
```
│ ┌── ⚠ ───────────────────────────────────────┐ │
│ │ Tu dirección queda fuera de nuestra        │ │
│ │ cobertura. Estás a 17,3 km y llegamos      │ │
│ │ hasta 15 km.      [ Recoger en el local ]  │ │
│ └────────────────────────────────────────────┘ │
```
Estado 6/7 · Servicio no disponible → mapa para marcar el punto
```
│ ┌── ⚠ ───────────────────────────────────────┐ │
│ │ No pudimos calcular la distancia ahora.    │ │
│ │ Marca tu casa en el mapa y seguimos.      │ │
│ └────────────────────────────────────────────┘ │
│ Toca el mapa o arrastra el pin hasta tu casa.  │
│ ┌────────────────────────────────────────────┐ │
│ │            [ mapa de Pamplona · 📍 ]        │ │
│ └────────────────────────────────────────────┘ │
```

## Qué verificar al revisar (Luis y Chaparro)
- [ ] Luis: los 8 estados existen, usan estos textos y no dejan pagar con un cálculo pendiente o fuera de cobertura.
- [ ] Chaparro: los códigos `DIRECCION_NO_ENCONTRADA`, `FUERA_DE_COBERTURA` y `FUERA_DE_CIUDAD` y el 503 con `usar_mapa` coinciden con el contrato.
- [ ] El total mostrado coincide con el que devuelve el servidor al confirmar el pedido.
