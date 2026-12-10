# SPEC-14 — Parrilla de citas y cambio de consultorio contra el Backend

Estado: en progreso (7-dic-2026). Alcance: `/admin/citas` y `/operador/agenda`
(parrilla, "Cambiar consultorio", tarjetas de temporales), `/admin/profesionales`
(lista, ficha, 409 del cupo, consultorio del día, jornadas de hoy).
Contrato con el Backend: cambia (ver "Contrato"). En el Backend es su SPEC-09.

## Problema

Citas y Profesionales piden las rutas del monolito (`/api/turnos/agenda/horario`,
`/api/turnos/consultorio-temporal`, `/api/turnos/profesionales`...), que el
Backend DigiTurno no tiene: las dos pantallas quedan en "Sin conexión con el
servidor". El Backend ya publicó la parrilla del día, el consultorio temporal,
el cambio definitivo y el cupo de dos médicos por consultorio.

## Hallazgos

- La pantalla ya tiene todo lo que pide el Backend (pestañas por jornada,
  varias citas por celda, "Fuera de horario", "Cambiar consultorio" con
  Solo este día / Hasta una fecha / Definitivo, aviso de choque con
  Intercambiar / Moverlo igual / Cancelar, temporales a cancelar en
  "Definitivo"). Falta hablar el contrato nuevo.
- `components/citas/ChoqueDeConsultorio.tsx` lee el 409 del monolito
  (`{ tipo: 'choque', choques }`); el Backend manda `{ conflicts }`.
- El Swagger (`/api/docs-json`) no describe las respuestas: la forma de la
  cita (`GET /appointments`) no está escrita. El adaptador acepta los nombres
  más probables y se confirma en la prueba por el túnel (T-14.6).
- Las secciones del Backend llegan como llaves (`professionals`,
  `action:change-professional`), no como rutas del menú (T-03.1).

## Propuesta

1. Adaptador puro `lib/citas/backend.ts` (con pruebas): parrilla, cita,
   409, temporales, pendientes de "Definitivo", cancelación, consultorios,
   programas y especialidades por médico, profesionales y jornadas de hoy.
2. Citas pide `GET /api/appointments/schedule?date=`. Filas con
   `bookable: false` se ven pero no ofrecen agendar. La columna muestra el
   consultorio del día y la marca "Consultorio temporal" si `temporary`.
   `cannotMoveReason` apaga "Cambiar profesional".
3. "Cambiar consultorio" (solo con `action:change-professional` o ADMIN):
   temporal → `POST /professionals/:id/temporary-office`; definitivo (además
   la sección Profesionales) → `GET` y `POST /professionals/:id/usual-office`
   con `cancelTemporaries` (los `current: true` marcados). 409: "X atiende
   ahí con N pacientes" y Intercambiar (`swap`), Moverlo igual (`continue`),
   Cancelar. 400: el mensaje tal cual. Al terminar, el `message` del Backend.
4. Tarjetas de temporales: `GET /office-assignments?date=` con su `label`;
   "Cancelar" → `POST /office-assignments/:id/cancel`. `trimmed` dice que se
   quedó hasta ayer.
5. Profesionales: lista `GET /professionals?all=true&date=hoy` (consultorio
   del día con `dayOffice`), alta `POST`, ficha `PATCH` con `onConflict` tras
   el 409, programas y especialidades con `PUT .../programs|specialties`,
   jornadas de hoy con `GET /professionals/shifts-today`.
6. Permisos: además de las rutas del menú se aceptan las llaves del Backend
   `action:change-professional` y `professionals`.

No cambia: crear, cancelar, mover y registrar la llegada de una cita, cargar
el reporte y "Cambiar profesional" siguen con las rutas del monolito (otra
spec, cuando el Backend publique sus respuestas).

## Contrato

`lib/contratos/agenda-y-consultorios.ts`. Errores `{ statusCode, message, error }`
(400, 403, 404, 409, 429), `message` en español.

| Verbo | Ruta | Cuerpo | Respuesta |
| --- | --- | --- | --- |
| GET | `/api/appointments/schedule?date=` | — | `{ date, appointmentMinutes, blocks[], outsideHours[] }` |
| GET | `/api/programs/by-professional` | — | nombres por médico |
| GET | `/api/specialties/by-professional` | — | nombres por médico |
| POST | `/api/professionals/:id/temporary-office` | `{ officeId, from, to, reason?, onConflict? }` | 201 `{ assignments, message }` · 409 `{ conflicts }` |
| GET | `/api/professionals/:id/usual-office` | — | `{ temporaries: [{ id, officeId, office, startDate, endDate, current }] }` |
| POST | `/api/professionals/:id/usual-office` | `{ officeId, onConflict?, cancelTemporaries? }` | 200 `{ cancelled, message }` · 409 |
| GET | `/api/office-assignments?date=` | — | `[{ id, professionalId, professional, officeId, office, startDate, endDate, reason, label }]` |
| POST | `/api/office-assignments/:id/cancel` | — | `{ assignment, change: cancelled\|trimmed\|none }` |
| GET | `/api/professionals?all=true&date=` | — | `[{ ..., dayOffice: { id, name, temporary, until } \| null }]` |
| PATCH | `/api/professionals/:id` | `{ name, serviceId, shift, fixedShift, officeId, fixedOffice, isActive, onConflict? }` | 200 · 409 · 400 |
| GET | `/api/professionals/shifts-today` | — | `{ date, shifts: [{ professionalId, shift }] }` |
| PUT | `/api/professionals/:id/programs` | `{ programIds }` | 200 |
| PUT | `/api/professionals/:id/specialties` | `{ specialtyIds }` | 200 |

Bloque: `{ shift: MORNING|AFTERNOON, label, from, to, rows: [{ time, bookable }],
columns: [{ professionalId, name, serviceId, service, officeId, office,
officeService, temporary, appointments }], cells: { 'id|HH:MM': [cita] } }`.
409: `{ conflicts: [{ id, name, shift, patients }] }`.

## Decisiones pendientes

- D-1: forma exacta de la cita (`status`, hora, estado del turno). El
  adaptador acepta `status` en inglés o español y la hora como `time`,
  `scheduledAt` o `date`+`time`. Se fija en T-14.6.

## Tareas

- [x] T-14.1 Contrato y adaptador puro con pruebas.
- [x] T-14.2 Parrilla contra `/appointments/schedule` (marca temporal, filas no agendables).
- [x] T-14.3 Cambiar consultorio temporal y definitivo, 409 con Intercambiar / Moverlo igual.
- [x] T-14.4 Tarjetas de temporales y cancelación.
- [x] T-14.5 Profesionales: lista, ficha, 409, consultorio del día, jornadas de hoy.
- [ ] T-14.6 Prueba por el túnel: parrilla de mañana, mover un médico un día
  al consultorio de otro con citas (409), Intercambiar, las dos columnas con
  la marca temporal, cancelar desde la tarjeta y ver que vuelven. Necesita la
  contraseña de `admin`.

## Criterios de aceptación

1. La parrilla de mañana se ve con pestañas Mañana/Tarde, varias citas por
   celda y el panel "Fuera de horario".
2. Mover un día a un consultorio ocupado muestra "X atiende ahí con N
   pacientes"; Intercambiar deja las dos columnas con "Consultorio temporal".
3. Cancelar el temporal desde su tarjeta los devuelve a su consultorio.
4. El 400 del Backend se muestra con su mensaje, sin cerrar la ventana.
5. `npm run verify` en verde.

## Fuera de alcance

Crear, cancelar, reprogramar y admisionar citas; cargar el reporte;
"Cambiar profesional"; tiempo real (SPEC-05).

## Riesgos

- Si la cita no trae los nombres que el adaptador espera, la parrilla sale
  con celdas sin nombre: se corrige en el adaptador, no en la pantalla.
