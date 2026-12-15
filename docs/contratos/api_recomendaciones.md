# Contrato de API · Asistente de recomendaciones (HU-09)

Para el chat del frontend (T3-08). Base `/api/v1`, mismas reglas que el [contrato del Sprint 2](api_sprint2.md):
errores `{"error": {"codigo", "mensaje", "detalles": []}}`. **Público**: no necesita token.

Las recomendaciones y el top de más vendidas se calculan en el backend con reglas propias en Python sobre los datos de la base: **la IA nunca elige ni inventa pizzas ni precios** (T4-13).
La IA generativa (T4-14) solo responde preguntas o mensajes libres del chat por otro endpoint, `POST /asistente/mensaje` (ver [api_sprint4_asistente.md](api_sprint4_asistente.md)); si no está disponible, el chat usa reglas. Solo se ofrecen pizzas activas, disponibles, de categoría activa y tamaños activos.

## POST /recomendaciones → 200 (T3-13, T3-14)
Cuerpo con las respuestas del chat (diseño T3-01, pasos P1 a P4):

```json
{"gustos": ["queso"], "evitar": ["chorizo"], "presupuesto": 60000, "personas": 2}
```

| Campo | Regla |
|---|---|
| `gustos` | «Sí quiero». Opcional. Máx. 10 de 60 caracteres. `queso`, `vegetales`, `picante` y `carne` agrupan ingredientes; cualquier otra palabra se busca en el nombre del ingrediente sin importar tildes, mayúsculas ni plural. `Sin preferencia` = sin filtro. La pizza debe llevar al menos uno. |
| `evitar` | «No quiero». Opcional. `Ninguno` = sin filtro. Nunca se ofrece una pizza que lleve alguno. |
| `presupuesto` | Número en pesos **mayor que cero**, total de las pizzas sin domicilio. El front convierte «60.000», «$60.000» o «60 mil» en `60000`. |
| `personas` | Entero ≥ 1. Más de 50 → `GRUPO_GRANDE` (atención por teléfono). |

Tamaños: Personal (25 cm) = 1 persona, Mediana (33 cm) = 2 y Familiar (40 cm) = 4. Para cada pizza se elige la
combinación más barata que alcance (máx. 10 por tamaño). Orden: más gustos cumplidos, luego más unidades
entregadas y, a igualdad, menor precio.

```json
{
  "tipo": "RECOMENDACIONES",
  "mensaje": "Estas opciones llevan queso y no llevan chorizo: Margarita ($ 32.900, mediana), Vegetariana ($ 36.900, mediana) y Cuatro quesos ($ 41.900, mediana).",
  "aviso": null,
  "gustos": ["queso"], "evitar": ["chorizo"], "presupuesto": 60000.0, "personas": 2,
  "no_reconocidos": [],
  "recomendaciones": [
    {"producto_id": 4, "nombre": "Margarita", "imagen_url": "/img/pizza-4.jpg", "categoria": "Clásicas",
     "titulo": "Margarita · Mediana", "etiqueta": "Más entregada", "unidades_entregadas": 3,
     "lineas": [{"variante_id": 11, "nombre": "Mediana", "cantidad": 1, "precio_unitario": 32900.0, "subtotal": 32900.0}],
     "total": 32900.0,
     "motivo": "Lleva queso; no lleva chorizo; Mediana alcanza para 2 personas; cuesta $ 32.900, dentro de tu presupuesto de $ 60.000; 3 unidades entregadas."}
  ],
  "alternativas": []
}
```

| `tipo` | Cuándo | Qué mostrar |
|---|---|---|
| `RECOMENDACIONES` | 1 a 3 tarjetas en `recomendaciones` | Tarjetas (diseño T3-02). «Ver detalle y pedir» usa `producto_id` y `lineas` (`variante_id`, `cantidad`). |
| `SIN_COINCIDENCIAS` | Ninguna pizza cumple gustos/exclusiones | `mensaje` + botones «Ajustar respuestas» / «Ver el menú completo». `alternativas`: hasta 3 pizzas que respetan lo que **no** quiere y el presupuesto (las más entregadas primero); puede venir vacía. |
| `PRESUPUESTO_INSUFICIENTE` | Hay pizzas con esos gustos pero ninguna cabe | `mensaje` con la opción más económica; esa opción viene en `alternativas`. |
| `GRUPO_GRANDE` | `personas` > 50 | `mensaje` con el teléfono +57 601 555 0198. |

* `etiqueta`: `Más entregada` (tiene unidades entregadas), `Disponible` (otras tienen ventas, esta no) o
  `Destacado de la casa` (no hay ningún pedido entregado; entonces `aviso` trae el texto
  «Aún no hay pedidos entregados, así que son destacados de la casa; no afirmamos cuáles son las más populares.»).
* `no_reconocidos`: palabras que no describen ningún ingrediente de la carta (para «No entendí tu respuesta»).

| Error | Cuándo |
|---|---|
| `422 DATOS_INVALIDOS` | presupuesto ≤ 0 o no numérico, personas < 1 o no entero, texto de más de 60 caracteres. |
| `422 DATOS_INVALIDOS` | el mismo ingrediente en `gustos` y `evitar`: `mensaje` «Mencionaste ese ingrediente en las dos respuestas. ¿Lo quieres o no?», `detalles: [{"campo": "evitar", "ingrediente": "champinones"}]`. |

## GET /recomendaciones/mas-vendidas?limite=3 → 200 (T3-14)
Ranking por unidades de pedidos **ENTREGADO** (los PENDIENTE y EN_PREPARACION no cuentan); empate → menor precio.
`limite` 1–10 (por defecto 3; otro valor → 422).

```json
{"tipo": "MAS_VENDIDAS", "mensaje": "Estas son las pizzas con más unidades entregadas.", "aviso": null,
 "items": [{"puesto": 1, "producto_id": 4, "nombre": "Margarita", "imagen_url": "/img/pizza-4.jpg",
            "categoria": "Clásicas", "etiqueta": "Más entregada", "unidades_entregadas": 3,
            "precio_desde": 22900.0, "variante_id": 10, "variante": "Personal"}]}
```

Sin ningún pedido entregado responde `"tipo": "DESTACADAS"`, `aviso` con el texto de arriba, `puesto` y
`unidades_entregadas` en `null` y etiqueta `Destacado de la casa` (orden de la carta y precio).
