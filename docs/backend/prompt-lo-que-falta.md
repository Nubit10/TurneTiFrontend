# Prompt para el Backend: lo que al Frontend le falta (SPEC-49)

El Frontend ya no llama ninguna ruta que el Backend no tenga
(`tests/rutas-del-backend.test.mjs`). Al compararlos quedaron cuatro cosas que
solo se pueden hacer con un cambio en el Backend. Cada una necesita la
aprobación del dueño antes de escribir código.

## 1. El nombre del negocio en el televisor

El televisor de cualquier negocio dice «ESE Hospital San Rafael de Chinu»: está
escrito en el Frontend, porque ninguna respuesta que ve un televisor trae el
nombre.

- Agregar `name` (el nombre del negocio) a `GET /screens/brand` y a `GET /brand`.
- Que `brand.changed` también salga cuando el super administrador cambia el
  nombre (`PATCH /businesses/:id`).

## 2. «Turnos en curso» sin el permiso de Reportes

La pantalla (sección `tickets`) lee los turnos del día de
`GET /reports/tickets`, que pide la sección `reports`. A quien tiene `tickets`
y no `reports` le sale «Falta el permiso de Reportes».

- Una lectura de los turnos de **hoy** para la sección `tickets`. Por turno:
  `ticketId`, `status`, `serviceId`, `professionalId`, `officeId`, `arrivedAt`,
  `firstCalledAt` y `patient`. Sin documento: esa pantalla no lo usa.

## 3. Unificar consultorios

El monolito unía dos consultorios que eran la misma puerta escrita de dos formas
(pasaba médicos, citas, asignaciones y turnos al que se queda, y desactivaba el
otro). En el Backend no existe. Mientras tanto el Frontend quitó el botón, y el
aviso de «número repetido» sugiere corregir el número o desactivar uno.

## 4. Red del hospital

El monolito guardaba la IP pública del hospital para decir si un equipo bloqueado
por PIN estaba adentro o afuera. En el Backend no existe (SPEC-17 dejó por fuera
la ubicación). El Frontend quitó la opción de Ajustes.

## Al terminar

Decir las rutas y los nombres exactos de los campos, para actualizar
`lib/contratos/` y `tests/datos/rutas-del-backend.json`.
