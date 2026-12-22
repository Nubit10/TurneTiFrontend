# SPEC-48 — Sin códigos ni números de turno: siempre el nombre

**Estado:** en progreso (21-dic-2026)
**Origen:** decisión del dueño (21-dic-2026) y SPEC-42 del Backend, fase 1.

## Problema

El sistema mostraba códigos (`C-001`, `CAJ-001`), números («Turno 12») y
prefijos de servicio. A las personas se les llama siempre por su nombre: el
código no le dice nada a nadie y obliga a cuidar un dato más.

El cambio va en dos fases. En la 1 (esta) el Backend ya manda los campos nuevos
y conserva los viejos. En la 2 quita los viejos, cuando el Frontend confirme que
ya no los lee.

## Hallazgos

- El código servía para tres cosas distintas: mostrarlo, saber si un consultorio
  está ocupado (`code !== null`) y reconocer si un llamado es el mismo. Las dos
  últimas pasan a `ticketId`.
- «Entregar turno» entregaba con un toque, sin pedir el nombre.
- Quedaban códigos guardados en el equipo: la cola sin red del consultorio, los
  atendidos de Turnos por servicio y la copia sin red del televisor.
- Al guardar Ajustes → Voz, las piezas que la pantalla no conoce se perdían.

## Propuesta

1. **Servicios:** sin campo ni columna de prefijo. No se manda ni se muestra.
2. **Entregar turno:** se escriben nombre y apellido, se toca el servicio y se
   entrega e imprime en el acto. Al cerrar el comprobante, el foco vuelve a
   «Nombre» para el siguiente. Si la persona ya está en la fila (409 `already_waiting`) sale el
   `message` con «Cancelar» y «Registrar otra vez» (`confirmDuplicate: true`).
3. **Turnos por servicio:** nombres en la fila, en el turno abierto y en los
   avisos. `patientName: null` se muestra «Sin nombre».
4. **Cartelera y televisor:** consultorio ocupado = `ticketId !== null`; mismo
   llamado = mismo `ticketId` y mismo `timesCalled`. El nombre de la persona
   sale siempre, aunque la columna Paciente esté apagada. Sin «Próximo turno».
5. **Comprobante, reportes, historial, consultorio, admisiones, citas y cierres
   sin registrar:** nombre en lugar de código. Reportes sin el filtro por código.
6. **Equipos bloqueados:** `device`, `network`, `location`, `identification`.
7. **Ajustes → Cartelera y → Voz:** no ofrecen `code` ni `number`, y nunca se
   mandan (400 desde la fase 2). Si el Backend aún los trae, en su lugar queda el
   nombre del paciente, como hace él desde la fase 2: la columna Paciente se
   enciende (salvo que ya haya cinco activas) y la pieza pasa a `patient`.
8. **Agenda de Citas por `POST`:** la búsqueda va en el cuerpo, no en la URL
   (`lib/api/agenda-de-citas.ts`). Si la ruta no existe (404 «Cannot POST…», el
   túnel en la fase 1), usa el `GET` de antes hasta recargar la página.

## Contrato

| Antes | Ahora |
| --- | --- |
| `POST /services { prefix }` | sin `prefix` |
| `POST /walk-in-tickets { serviceId }` | `{ serviceId, firstName, lastName, confirmDuplicate? }` |
| `code` en `/counter`, `/admissions`, `/doctor/*`, comprobantes, cierres y reportes | `patientName` (y `id` / `ticketId`) |
| `slots[].code`, `nextCode`, `nextNumber` | `slots[].ticketId`, `patientName` |
| `ticketCode` en citas e historial | `ticket` / `patientName` |
| `GET /reports/tickets?code=` | se quitó |
| `GET /appointments/schedule?…&q=` | `POST /appointments/schedule/search` |
| `GET /appointments/schedule/:professionalId?…&q=` | `POST /appointments/schedule/:professionalId/search` |
| `code` en `/blocked-devices` | `device`, `network`, `location`, `identification` |

No cambian: el PIN del médico, la vinculación del televisor y el `code` de los
errores (`stale_screen`, `confirm_call`, `already_waiting`).

## Privacidad

El nombre del paciente no va en URL, `console.log` ni analítica, y no se guarda
en el equipo: ni en la cola sin red del consultorio, ni en los atendidos de
Turnos por servicio, ni en la copia sin red del televisor.

## Tareas

- [x] T-48.1 Contratos y traducción.
- [x] T-48.2 Servicios, Entregar turno y Turnos por servicio.
- [x] T-48.3 Cartelera, televisor, Ajustes → Cartelera y → Voz.
- [x] T-48.4 Comprobante, reportes, historial, consultorio, admisiones, citas y
  equipos bloqueados.
- [x] T-48.5 Pruebas y `npm run verify`.
- [ ] T-48.6 Prueba por el túnel con `admin` y el PIN de un médico.
- [ ] T-48.7 Con el túnel en la fase 2: repetir la prueba, ver que el nombre no
  salga en ninguna URL de Citas, quitar el `GET` de respaldo y el paso de `code` a
  Paciente, y avisar al Backend para que quite los `GET`.
- [x] T-48.8 Frontend listo para la fase 2, sin romper la fase 1 (21-dic-2026):
  agenda por `POST` y Ajustes sin `code` ni `number`.

## Criterios de aceptación

- Ninguna pantalla, comprobante impreso ni reporte muestra `C-001`, «Turno 12»
  ni un prefijo.
- Con la columna Paciente apagada, el televisor sigue diciendo a quién llaman.
- «Repetir» vuelve a anunciar; una relectura de la misma foto no.
- Guardar Ajustes nunca manda `code` ni `number`; donde estaban, queda el paciente.
- El PIN del médico y la vinculación del televisor siguen iguales.

## Fuera de alcance

- Las reglas heredadas del monolito que no leen el Backend nuevo.
- El texto de la voz: puede decir «turno 3» mientras el Backend no lo migre.
- El código del negocio en `/medico` (PIN viejo) y en los televisores viejos: se
  retira desde el 28-dic-2026. `/api/brand/logo/{codigo}` ya no lo usa nadie.
