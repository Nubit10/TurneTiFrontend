# SPEC-74 — Pisos, salas de espera y televisores

Estado: hecha y probada en local (25-dic-2026); falta que el dueño la revise.
Pedido del dueño: 25-dic-2026, con capturas. Aprobado ese día: «Hazlo así — Frontend, backend y tu base con
copia previa; cada televisor puede mostrar varias salas». Alcance: `/admin/pantallas`, `/admin/modulos`,
`/admin/admisiones`, `/admin/usuarios`, `/admin/reportes`, `/operador/*`, `/televisores/vincular`, comprobante.
Contrato con el Backend: cambia; necesita su SPEC-62. Reemplaza la lista por televisor de la SPEC-73.

## Problema

1. La tarjeta grande era una sala y adentro llevaba televisores. Con dos salas en el mismo piso salían dos
   tarjetas grandes, y no se entendía qué era qué.
2. El piso se escribía a mano y era opcional: quedaban «Piso 1», «piso 1» o nada.
3. En Televisores se creaba «Nueva sala» y en Ventanillas «Nueva sala con ventanillas»: dos formas de lo mismo.
4. Un consultorio no decía en qué sala esperan sus pacientes. El portero no podía decir a qué sala ir.

## Propuesta

**Piso → Sala de espera → Consultorios y ventanillas.** El televisor está en un piso y muestra una o varias
salas de ese piso.

**«Salas y televisores»** (antes «Televisores»). Una tarjeta grande por piso: arriba sus salas, cada una con sus
consultorios y ventanillas debajo del nombre; abajo todos sus televisores, con «Muestra: …» y el nombre de las
salas. «Agregar piso» pide el piso y el nombre de su primera sala.

**El piso siempre se elige de una lista.** Empieza con 1, 2 y 3. Al usar o elegir el último, salen los tres
siguientes (4, 5 y 6; luego 7, 8 y 9…).

**Una sola ventana «Nueva sala de espera»** en todo el sistema. Desaparece «Nueva sala con ventanillas».

**Al crear un consultorio o una ventanilla** se eligen el piso y la sala, y se dice en qué televisor se verá. Si
falta la sala, se crea ahí mismo. Si solo hay una, ya viene elegida. Al editarlo se puede cambiar.

**El piso y la sala se dicen en todas partes:** portero (salas agrupadas por piso), admisionista, comprobante,
usuarios y reportes, que además se filtran por piso y por sala.

## Reglas

- Todo consultorio y toda ventanilla tienen sala; toda sala tiene piso; todo televisor tiene piso y al menos una
  sala, salvo el que es solo de publicidad.
- Al cambiar de piso un televisor se le eligen otra vez las salas: las de antes son del piso que deja.
- Todo se puede cambiar después: nombre y piso de la sala, sala del consultorio, salas del televisor.
- Una sala con consultorios o ventanillas activos no se borra: se dice por qué antes de intentarlo.
- Los consultorios que llegaron con la agenda y no tienen sala salen en un aviso, en Consultorios y en «Salas y
  televisores»: mientras tanto sus llamados no salen en ningún televisor.
- Una sala que ningún televisor muestra lleva una marca. No impide guardar.

## Contrato

- `GET /rooms` → `{ rooms, screens, withoutRoom }`. `rooms[]`: `floor` (número), `offices`, `desks`,
  `admissionsWaiting`, `shownIn`. `screens[]`: `floor` y `roomIds`, sin `roomId` ni `officeIds`.
- `POST /screens`, `POST /screens/pair`, `PUT /screens/order`, `PUT /screens/display`. Se quitan
  `/rooms/:id/screens*`, `/rooms/:id/display` y `/screens/uncovered-offices`.
- `roomId` obligatorio en `POST /offices`, sin `screenIds`. `GET /offices` trae `room`.
- `floor` es un número en todas las respuestas. El comprobante trae `room` y `floor`.
- `GET /reports/tickets` recibe `floor` y `roomId`, y cada fila trae `room` y `floor`.

## Tareas

- [x] T-74.1 Contratos, traducción pura y pruebas
- [x] T-74.2 Piezas comunes: elegir el piso, elegir la sala y «Nueva sala de espera»
- [x] T-74.3 «Salas y televisores» por pisos, vincular (panel y QR) y editor
- [x] T-74.4 Consultorios y Ventanillas con piso y sala
- [x] T-74.5 Portero, admisionista, usuarios, comprobante y reportes
- [x] T-74.6 Backend de prueba y rutas
- [x] T-74.7 `verify`, navegador (1366 y 390) y la API en una copia de la base
