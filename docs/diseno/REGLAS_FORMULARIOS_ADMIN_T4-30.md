# T4-30 · Reglas y mensajes de los formularios de administración

Responsable: Andrés Contreras · Issue #129
Aplica a Costo de envío (T4-31), Categorías (T4-33), Cupones (T4-35) y Usuarios (T4-37), y a los formularios de
Productos ya existentes. El código compartido está en `frontend/src/lib/validacionAdmin.js` (con pruebas).
El servidor repite las mismas reglas: la pantalla avisa pronto, el servidor decide.

## Principios
1. **El mensaje va junto al campo** (debajo, en rojo, con `aria-describedby`) y el campo se marca `aria-invalid`.
   Además hay un resumen arriba solo si el error no pertenece a un campo (p. ej. 409 de nombre repetido va al campo nombre).
2. Se valida al enviar y, después, al salir de cada campo. Un campo tocado y corregido pierde su error al instante.
3. Mientras hay errores el botón **Guardar** sigue activo (para que se vean todos los errores), pero no envía.
4. Los textos dicen qué hacer, no solo qué falló.
5. Los estados se muestran con **nombre legible**, nunca con el código técnico (tabla al final).
6. Un botón deshabilitado **explica el motivo a su lado** (texto visible, no solo `title`).

## Reglas por campo
| Formulario | Campo | Regla | Mensaje |
|---|---|---|---|
| Zona | Nombre | Obligatorio, máx. 60 | «Escribe el nombre de la zona.» / «Máximo 60 caracteres.» |
| Zona | Km desde | Número ≥ 0 | «Los kilómetros no pueden ser negativos.» / «Escribe un número.» |
| Zona | Km hasta | Número > km desde | «Debe ser mayor que los km de inicio (X).» |
| Zona | Tarifa | Número ≥ 0, sin decimales de centavo | «La tarifa no puede ser negativa.» / «Escribe un valor en pesos.» |
| Zona | Cruce | No se cruza con otra zona **activa** | «Se cruza con «Zona intermedia» (3–6 km). Ajusta los kilómetros.» |
| Categoría | Nombre | Obligatorio, máx. 100, único (sin distinguir mayúsculas) | «Escribe el nombre de la categoría.» / «Ya existe una categoría con ese nombre.» |
| Categoría | Orden | Entero 0–999 | «El orden va de 0 a 999.» |
| Cupón | Código | 3–30: letras, números, `-`, `_`; se guarda en MAYÚSCULAS; único | «Usa de 3 a 30 letras, números, guion o guion bajo.» / «Ya existe un cupón con ese código.» |
| Cupón | Porcentaje | Entero de 1 a 100 | «El descuento va de 1 % a 100 %.» |
| Usuario | Nombre | Obligatorio, máx. 100 | «Escribe el nombre.» |
| Usuario | Correo | Formato válido, único | «Escribe un correo válido, por ejemplo nombre@pizzasmart.co.» / «Ya existe una cuenta con ese correo.» |
| Usuario | Contraseña temporal | 8 a 128 caracteres | «Usa al menos 8 caracteres.» |
| Usuario | Rol | Empleado o Administrador (alta) | «Elige un rol.» |

## Botón «Eliminar» deshabilitado: motivo visible
| Dónde | Condición | Texto junto al botón |
|---|---|---|
| Categorías | Tiene productos | «No se puede eliminar: tiene 3 productos. Desactívala o muévelos.» |
| Cupones | Ya se usó en pedidos | «Usado en 4 pedidos: no se puede eliminar, desactívalo.» |
| Usuarios | (no hay Eliminar) | Para quitar acceso se usa **Desactivar**. Sobre la propia cuenta: «No puedes desactivar tu propia cuenta.» |
| Productos | Tiene pedidos | «Tiene pedidos: desactívalo en lugar de eliminarlo.» |

## Estados con nombre legible
| Código | Se muestra |
|---|---|
| PENDIENTE | Pendiente |
| EN_PREPARACION | En preparación |
| ENTREGADO | Entregado |
| ADMIN / EMPLEADO / CLIENTE | Administrador / Empleado / Cliente |
| activo = true / false | Activo / Inactivo |
| RECOGER / DOMICILIO | Recoger en el local / Domicilio |

## Confirmaciones
Eliminar siempre pide un segundo paso: el botón cambia a «¿Seguro? Eliminar» durante 5 segundos (o un diálogo con
«Cancelar»). Guardar y desactivar no piden confirmación pero muestran el aviso de éxito.
