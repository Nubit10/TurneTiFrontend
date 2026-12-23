# Prompt para el Backend: lo que al Frontend le falta (SPEC-49)

> **Hecho el 22-dic-2026** (SPEC-45 del Backend, SPEC-51 aquí). Queda como historia.

El Frontend ya no llama ninguna ruta que el Backend no tenga
(`tests/rutas-del-backend.test.mjs`). Al compararlos quedaron dos cosas que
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

## Descartadas por el dueño (22-dic-2026)

Unificar consultorios y la red del hospital eran del sistema viejo, que ya no se
usa. No se piden al Backend y su código salió del Frontend.

## Al terminar

Decir las rutas y los nombres exactos de los campos, para actualizar
`lib/contratos/` y `tests/datos/rutas-del-backend.json`.
