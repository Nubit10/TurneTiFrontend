# Para el Backend: el Frontend ya no usa códigos (SPEC-42, fase 1)

Copia todo lo que sigue y pásalo al Backend.

---

**El frontend ya no lee `code`, `nextCode`, `ticketCode`, `prefix`, `number`, `label` ni `nextNumber`, y manda siempre nombre y apellido.**

Detalle, para que puedas empezar la fase 2:

1. **Servicios:** `POST` y `PATCH /services` van sin `prefix`.
2. **Entregar turno:** `POST /walk-in-tickets` manda `{ serviceId, firstName, lastName }`. Con el 409 `already_waiting` muestra tu `message` y, si la persona acepta, repite con `confirmDuplicate: true`.
3. **Cartelera y televisor:** consultorio libre es `ticketId: null`. El mismo llamado es el mismo `ticketId` con el mismo `timesCalled`. No quites `ticketId` de `ticket.called` ni de `slots[]`: sin él, el llamado se descarta.
4. **`patientName` en `slots[]` y en `ticket.called`** hace falta siempre, también con la columna Paciente apagada. Si es `null`, el televisor dice «Paciente en atención».
5. **Reportes:** no se manda el filtro `code`.
6. **Ajustes:** ya no se ofrecen `code` ni `number`. Si vienen guardados en las columnas de la cartelera o en las piezas de la voz, se devuelven en el `PUT` en su lugar. Solo hay un cambio: si con la columna `code` encendida se pasaría de cinco columnas activas, va apagada. Cuando los migres, no hace falta avisar.
7. **`GET /brand/logo/{codigo}`:** ninguna pantalla lo usa. Puedes quitarlo.
8. **`code` de los errores** (`stale_screen`, `confirm_call`, `already_waiting`, `has_appointment`, `doctor_not_here`…): el Frontend sí los lee. No se tocan.

**Todavía se usa hasta el 28-dic-2026:** el código del negocio (`businessCode`) en `/medico` con el PIN viejo y en los televisores viejos. `business.code` de la respuesta del login se lee, pero no se muestra.

**`number` y `label` se refieren solo al turno.** El Frontend sigue leyendo el `number` de los consultorios y de las ventanillas, y el `label` de las jornadas de la agenda, de `/office-assignments` y de los roles de usuario. Tampoco cambia el `code` de la vinculación del televisor. Esos no se quitan.

**Una pregunta.** La agenda busca con `GET /appointments/schedule?…&q=`, y ahí puede ir el nombre del paciente en la URL. Es el contrato anterior y no se cambió. ¿Lo pasamos a un `POST`, como `/appointments/search`?

**Falta probar contra tu servidor.** Lo de arriba está probado con datos simulados y pruebas automáticas, no por el túnel. Conviene hacer esa prueba antes de quitar los campos viejos.
