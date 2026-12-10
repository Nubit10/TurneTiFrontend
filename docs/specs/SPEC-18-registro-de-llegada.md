# SPEC-18 — Registro de llegada contra el Backend

Estado: en progreso (8-dic-2026). Alcance: Admisiones
(`app/operador/admisiones`), Citas (`/admin/citas`) y Agenda
(`/operador/agenda`), las dos últimas en `components/citas/AgendaCitasClient.tsx`.
Contrato con el Backend: su SPEC-13. Base `/api`, Bearer (lo pone `proxy.ts`).

## Problema

La llegada se registraba con rutas del monolito (`/api/turnos/citas` y
`/api/turnos/citas/llegada`) que el Backend real no tiene: Admisiones no
encontraba a nadie y "Confirmar llegada" fallaba. El Backend ya registra la
llegada y entrega el comprobante.

## Propuesta

1. **Botón "Registrar llegada"** en Admisiones, Citas y Agenda (las cuentas
   con la sección `arrivals`, `appointments` o `agenda`; quien ve la pantalla
   lo ve). Solo con la cita `SCHEDULED` (y de hoy en Citas/Agenda). Con
   `cannotAdmitReason` va deshabilitado y con ese texto. Llama a
   `POST /appointments/:id/arrival` sin cuerpo; sin pregunta previa (un clic).
2. **Comprobante** (`components/citas/ComprobanteDeLlegada.tsx`, ventana
   común): el código en grande, "Consultorio `officeNumber` · `office`", el
   médico, la hora de la cita y "`ahead` pacientes antes que usted". Con
   `late`: "Llegó tarde: pasa después de los que llegaron a tiempo". Con
   `alreadyRegistered`: "Ya tenía su llegada registrada" y el mismo
   comprobante.
3. **Ver otra vez el comprobante**: `GET /tickets/:ticketId/receipt` (cuando
   la cita trae el id de su turno).
4. **Admisiones** busca con `POST /appointments/search { document }`. Cada
   cita de hoy trae `ticketCode` y `ticket`: si ya llegó, se ve el código en
   lugar del botón (y "Ver comprobante").
5. **Citas/Agenda**: cada cita trae `ticket` (`code`, `status`, `late`) o
   `null`. Se ve el código y "En espera" (`WAITING`) o "Llamado" (`CALLED`).
   Con `cannotMoveReason`, "Cambiar profesional" queda deshabilitado con ese
   texto.
6. Tras registrar se vuelve a pedir la búsqueda o la agenda.

Errores: se muestra `message`. 400 (cancelada, otro día, atendida, el médico
no atiende hoy), 404 (no existe), 409 (cambió mientras se registraba: se
vuelve a buscar).

Adaptador puro `lib/citas/llegada.ts` (con pruebas).

Nota: el comprobante muestra el código siempre, como pide el Backend. Antes
Admisiones lo escondía si la sala trabajaba con la cartelera de nombres.

## Contrato

`lib/contratos/llegada.ts`:

| Ruta | Respuesta |
| --- | --- |
| `POST /appointments/:id/arrival` | 201 `{ ticket: { id, code, status, appointmentTime, arrivedAt, late }, receipt: { code, service, professional, office, officeNumber, appointmentTime, patientName, late, ahead }, alreadyRegistered }` |
| `GET /tickets/:id/receipt` | 200 el `receipt` (suelto o en `{ receipt }`) |
| `POST /appointments/search` `{ document }` | 200 citas con `ticketCode`, `ticket`, `cannotAdmitReason` |

## Tareas

- [x] T-18.1 Spec y contrato.
- [x] T-18.2 Adaptador puro y pruebas.
- [x] T-18.3 Comprobante común y botón en Citas/Agenda (código y estado
  del turno en la cita, `cannotMoveReason`).
- [x] T-18.4 Admisiones contra `/appointments/search` y la llegada nueva.
- [ ] T-18.5 Prueba por el túnel: llegada de una cita de hoy (X-001); otra
  vez (mismo código y "Ya tenía su llegada registrada"); cita con la hora
  pasada ("Llegó tarde"); en Citas la cita con su código y "En espera".
  **Falta:** la contraseña de `admin`.

## Criterios de aceptación

1. Un clic en "Registrar llegada" abre el comprobante con el código.
2. Repetirlo muestra el mismo código y el aviso de ya registrada.
3. La agenda y la búsqueda se recargan después.
4. `npm run verify` en verde.
