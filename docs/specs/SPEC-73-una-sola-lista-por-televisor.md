# SPEC-73 — Una sola lista por televisor: consultorios y ventanillas

Estado: hecha y probada en local (25-dic-2026); falta que el dueño la revise.
Pedido del dueño: 25-dic-2026, con capturas. Aprobado ese día: «Una lista por televisor, con consultorios y
ventanillas; quito la de la sala», y «no hagas obligatorio lo de pedir el televisor al crear». Alcance:
`/admin/pantallas`, `/admin/modulos`, `/admin/admisiones`, `/televisores/vincular`.
Contrato con el Backend: cambia; necesita su SPEC-61.

## Problema

1. Había dos listas: la de la sala («Consultorios de esta sala») y la del televisor («Qué muestra»). Agregar un
   consultorio a la sala no decía en qué televisor salía, y el televisor podía ignorar esa lista.
2. Las ventanillas salían solas en «los televisores de su sala», sin poder elegir cuáles ni verlo.

## Propuesta

**En el televisor, una sola lista.** «Qué muestra» tiene dos grupos, Consultorios y Ventanillas. Cada uno se
marca con un toque; «Marcar todos» por grupo y un buscador desde 8. Los nombres van completos.

**En la sala, solo información.** Cada televisor dice en su tarjeta cuántos consultorios y ventanillas muestra.
La lista «Qué muestra cada televisor», debajo de los televisores, se quitó el mismo día: al dueño no le pareció
intuitiva y repetía lo de la tarjeta. Desaparecen «Consultorios de esta sala» y
su ventana.

**Al vincular un televisor nuevo** vienen marcados los que todavía no salen en ninguno; se pueden cambiar.

**Al crear un consultorio o una ventanilla** se ofrece «¿En qué televisor sale?», opcional. Con un solo
televisor viene marcado. Sin elegir, se crea igual y queda en el aviso «sin televisor». Al editarlo, se dice en
qué televisores sale, con un enlace a Televisores: lo mismo no se decide en dos sitios.

**El aviso «sin televisor»** incluye las ventanillas y dice cómo arreglarlo: marcarlo en un televisor.

## Reglas

- La lista puede quedar vacía. Se avisa que así el televisor no muestra ningún llamado, sin impedir guardar.
- La ventanilla conserva su sala: de ella depende la fila de espera. El consultorio ya no tiene sala.
- Un televisor de publicidad no muestra turnos: no se ofrece al crear.
- «Copiar de otro televisor» copia la lista completa.

## Contrato

- `rooms[].screens[].officeIds`: todo lo que muestra. Sin `show`, `showAdmissions` ni `rooms[].offices`.
- `screenIds` opcional en `POST /offices` y `POST /rooms/:id/desks`. Sin `roomId` en `/offices`.
- `uncovered-offices`: `isDesk` y `roomName`. Se quita `PUT /rooms/:id/offices`.

## Tareas

- [x] T-73.1 Contratos, traducción pura y pruebas
- [x] T-73.2 «Qué muestra», tarjeta de la sala, vincular (panel y QR) y aviso
- [x] T-73.3 «¿En qué televisor sale?» en Consultorios y Ventanillas
- [x] T-73.4 Backend de prueba y rutas
- [x] T-73.5 `verify`, navegador (1366 y 390) y la API en una copia de la base
