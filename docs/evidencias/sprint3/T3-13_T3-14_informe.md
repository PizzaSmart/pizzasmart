# T3-13 / T3-14 · Motor de recomendaciones, más vendidas y alternativas (HU-09)

Responsable: chaparr005 · Estado: **ejecutado** · 2026-12-07. Validación completa en
[`../sprint4/T4-13_informe.md`](../sprint4/T4-13_informe.md). Contrato:
[`docs/contratos/api_recomendaciones.md`](../../contratos/api_recomendaciones.md).

## T3-13 · Motor según ingredientes, presupuesto y personas
`POST /api/v1/recomendaciones` (público). Reglas tomadas de los diseños T3-01 y T3-02:
* «Sí quiero»: la pizza debe llevar al menos uno; `queso`, `vegetales`, `picante` y `carne` agrupan ingredientes.
* «No quiero»: nunca se ofrece una pizza que lo lleve.
* Personas: Personal = 1, Mediana = 2, Familiar = 4; se elige la combinación más barata que alcance (máx. 10 por tamaño).
* Presupuesto (> 0, sin domicilio) como tope; orden: gustos cumplidos, unidades entregadas y menor precio.

Ejemplo del diseño con la base de demostración (queso, sin chorizo, $ 60.000, 2 personas):

```
RECOMENDACIONES · Estas opciones llevan queso y no llevan chorizo: Margarita ($ 32.900, mediana),
Vegetariana ($ 36.900, mediana) y Cuatro quesos ($ 41.900, mediana).
  Margarita · Mediana      $ 32.900  Más entregada
  Vegetariana · Mediana    $ 36.900  Más entregada
  Cuatro quesos · Mediana  $ 41.900  Más entregada
```

## T3-14 · Más vendidas y alternativas
* `GET /api/v1/recomendaciones/mas-vendidas`: solo unidades de pedidos ENTREGADO; empate → menor precio.
  Con el seed: 1 Margarita (3), 2 Pamplona (3), 3 Vegetariana (2). PS-1049 y PS-1050 no cuentan.
* Sin ventas entregadas: `DESTACADAS` con el aviso «no afirmamos cuáles son las más populares».
* Sin coincidencias: hasta 3 `alternativas` que respetan lo que no quiere y el presupuesto (las más entregadas primero).
* Presupuesto insuficiente: se informa la opción más económica con esos gustos.
