# SPEC-16 — Citas: un buscador, carga por jornada y tarjetas con scroll infinito

Estado: en progreso (8-dic-2026). Alcance: `/admin/citas` y `/operador/agenda`
(`components/citas/AgendaCitasClient.tsx`). Contrato con el Backend: cambia
(en el Backend, su SPEC-12). Reemplaza la parrilla de SPEC-14 (`blocks`,
`cells`, `rows`, `outsideHours`).

## Problema

La agenda se pedía entera (dos jornadas, todas las citas) y se filtraba en el
navegador con dos buscadores ("Paciente" y "Médico o consultorio"). Con 240
citas en un día la respuesta pesa y la pantalla se vuelve lenta. El Backend
ahora filtra, separa por jornada y entrega las citas de cada médico por
páginas de 10.

## Propuesta

1. **Un solo buscador**: "Paciente, cédula, médico o consultorio". Su texto
   va en `q`, 300 ms después de dejar de escribir. El selector de servicio se
   queda y manda `serviceId` (las opciones salen de las tarjetas del día y no
   se pierden al filtrar).
2. **Carga por jornada**: cada cambio de fecha, pestaña, texto o servicio
   pide `GET /api/appointments/schedule?date&shift&q&serviceId`.
   - Barra: "`summary.appointments` citas agendadas · `summary.attended`
     atendidas · `summary.professionals` médicos atienden".
   - Pestañas con `shifts[i].appointments` (ya filtrados). Si la activa queda
     en 0 y la otra no: "Hay resultados en la otra jornada" con botón.
   - Tarjeta: "`attended` de `total` atendidas" y "`total` citas". Con
     `total` 0: "Sin citas" y el botón de agendarle. `matchedBy: 'patient'`
     resalta las citas del paciente buscado.
   - `shifts[].slots` son las horas sugeridas para agendar a mano (antes,
     filas con `bookable`).
3. **Scroll infinito por tarjeta**: el cuerpo tiene alto fijo y su propio
   scroll. Cerca del final, con `hasMore`, pide
   `GET /api/appointments/schedule/:professionalId?date&shift&q&serviceId&offset=<cargadas>&limit=10`
   y añade `items` al final (sin repetir ids). Una sola petición en curso
   por tarjeta; spinner al pie. Una página que llega después de cambiar de
   filtro se descarta.
4. **Recargar**: tras agendar, mover, cancelar, cambiar de profesional o
   cargar el reporte se vuelve a pedir la agenda; las páginas se reinician.
5. Errores 400, 403 y 404: se muestra `message`.

Adaptador puro `lib/citas/agenda-por-tarjetas.ts` (con pruebas). Para no
reescribir el alta, el selector de hora ni "Nueva cita", la agenda se
traduce también al `HorarioDia` de siempre: la jornada visible con sus
tarjetas y la otra solo con su horario y sus franjas.

Qué deja de haber: "Día completo" en la tarjeta (solo llega una jornada a la
vez), la lista aparte de resultados de paciente (ahora es el mismo
buscador) y "Fuera de horario" (el Backend ya no lo manda). Los datos "en
sala / no respondió" bajo la barra se calculan solo cuando la tarjeta tiene
todas sus citas cargadas.

## Contrato

`lib/contratos/agenda-y-consultorios.ts`:

| Ruta | Respuesta |
| --- | --- |
| `GET /appointments/schedule?date&shift&q&serviceId` | `{ date, shift, summary: { appointments, attended, professionals }, shifts: [{ shift, label, from, to, appointments, slots }], cards: [{ professionalId, name, serviceId, service, officeId, office, officeServiceId, officeService, officeNumber, temporary, matchedBy, total, attended, appointments, hasMore }] }` |
| `GET /appointments/schedule/:professionalId?…&offset&limit` | `{ professionalId, offset, limit, total, items, hasMore }` |

Sin `shift` devuelve la mañana. Errores 400 (fecha, shift, `limit` > 50, `q`
> 100 caracteres), 403, 404 con `message` en español.

## Tareas

- [x] T-16.1 Spec y contrato.
- [x] T-16.2 Adaptador puro y pruebas.
- [x] T-16.3 Buscador único y carga por jornada.
- [x] T-16.4 Tarjetas con alto fijo y scroll infinito.
- [ ] T-16.5 Prueba por el túnel: médico con más de 10 citas carga las
  siguientes 10 sin repetir; "cons 3" deja solo el consultorio 3; 4 dígitos
  de una cédula dejan solo esa cita; un médico sin citas sale con su tarjeta
  vacía. **Falta:** la contraseña de `admin`.

## Criterios de aceptación

1. Escribir en el buscador pide la agenda una vez, 300 ms después.
2. Al bajar en una tarjeta con más de 10 citas llegan las siguientes 10, sin
   repetir y sin peticiones dobles.
3. Las pestañas y la barra muestran los números del Backend.
4. `npm run verify` en verde.
