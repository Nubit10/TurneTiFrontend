# SPEC-15 — Carga de la agenda, recalcular jornadas y purga contra el Backend

Estado: en progreso (8-dic-2026). Alcance: `/admin/citas` y `/operador/agenda`
("Cargar agenda del hospital" y "Anonimizar datos"), `/admin/profesionales`
("Recalcular jornadas"). Contrato con el Backend: cambia (ver "Contrato"). En
el Backend es su SPEC-10.

## Problema

La carga del reporte, la purga y el recálculo de jornadas existían en el
monolito con sus rutas (`/api/turnos/citas/importar`, `/api/turnos/citas/purga`).
El Backend DigiTurno no las tiene: subir el reporte falla con "Sin conexión" y
no hay forma de recalcular jornadas ni de purgar. El Backend ya publicó las
tres operaciones.

## Hallazgos

- `components/citas/CargarReporteCitas.tsx` ya tiene la ventana en pasos, el
  "¿Cargar un día que ya pasó?" y el resumen con rechazos; habla el contrato
  del monolito (campo `archivo`, `confirmarDiaPasado`, resumen en cifras).
- `components/seguridad/PurgaDatosModal.tsx` (vista previa sin escribir,
  fecha tecleada a mano) existe pero ninguna pantalla la abre.
- Profesionales no tiene botón de recálculo; los tipos `ResumenRecalculo`
  (`lib/turnos/types.ts`) son del monolito.
- `proxy.ts` reenvía el cuerpo con `rewrite`. Next guarda en memoria hasta
  `proxyClientMaxBodySize` (10 MB por defecto) y corta lo que pase: un
  reporte de casi 10 MB llegaría al Backend mutilado. Se sube a 11 MB.

## Propuesta

1. Adaptador puro `lib/citas/carga-del-backend.ts` (con pruebas): pregunta de
   día pasado del 409, desenlace del 201 (tono, título, mensaje, aviso
   oculto, avisos, rechazos), ajustes del recálculo y resumen de la purga.
2. **Cargar agenda** (Citas y Agenda, los dos roles):
   `POST /api/appointments/import` con `FormData` (`file`).
   - 409 con `requiresConfirmation: 'past-day'`: ventana con `message` y las
     fechas de `dates`; "Sí, cargar" reenvía el mismo archivo con
     `confirmPastDays = 'true'`.
   - 201: título `result.title`, mensaje `result.message` con el tono
     `result.tone` (`success` verde, `with-problems` ámbar, `nothing` rojo).
     `result.hiddenNotice` aparte, neutro. `result.notices` como avisos
     neutros. `errors` como "PACIENTE (fila N): motivo" o "Fila N: motivo".
     Luego se recarga `GET /api/appointments/schedule?date=` del día visible.
   - 400, 413, 429, 503: `message` tal cual. Un archivo de más de 10 MB se
     detiene antes de subirlo, con el mismo aviso.
3. **Recalcular jornadas** (Profesionales): ventana con "Desde" y "Hasta"
   opcionales (las dos o ninguna). `POST /api/professionals/shifts/recalculate`
   con `{ from, to }` o sin cuerpo. Muestra días mirados, profesionales
   revisados y cada ajuste "nombre: antes → después". 400 con `message`.
   Después recarga la lista.
4. **Purga** (solo rol ADMIN; a los demás no se les muestra): botón
   "Anonimizar datos" en Citas. Vista previa `GET /api/appointments/purge`
   (`?before=` si se eligió fecha; sin ella el Backend usa hoy menos 6
   meses), que no escribe. Confirmar: el usuario escribe la fecha límite y se
   manda `POST /api/appointments/purge { before, confirmation }`. Los 400 se
   muestran con su `message`.

Qué NO cambia: la ventana de pasos de la carga, la parrilla, el resto de
Profesionales. Se quita la pregunta de "consultorios sin número" tras la
carga: pedía rutas del monolito que el Backend no tiene.

## Contrato

Tipos en `lib/contratos/carga-de-agenda.ts`. Base `/api`, Bearer (lo pone
`proxy.ts`).

| Ruta | Cuerpo | Respuestas |
| --- | --- | --- |
| `POST /appointments/import` | `FormData`: `file`, `confirmPastDays?` | 201 `{ result: { title, message, tone, hiddenNotice?, notices? }, errors? }`; 409 `{ requiresConfirmation: 'past-day', message, dates }`; 400/413/429/503 `{ message }` |
| `POST /professionals/shifts/recalculate` | `{ from, to }` opcional | `{ from, to, daysLooked, professionalsReviewed, adjustments: [{ id, name, before, after }] }` |
| `GET /appointments/purge?before=` | — | `{ before, days, appointments, tickets }` |
| `POST /appointments/purge` | `{ before, confirmation }` | igual que el GET; 400 `{ message }` |

La forma de cada error de fila no está escrita: se aceptan `row`/`fila`/`line`,
`patient`/`paciente` y `reason`/`message`/`motivo`.

## Decisiones pendientes

- D-1: ¿`errors` viene en la raíz o dentro de `result`? Se aceptan los dos;
  confirmar en la prueba por el túnel.

## Tareas

- [x] T-15.1 Spec y contrato.
- [x] T-15.2 Adaptador puro y pruebas.
- [x] T-15.3 Carga de la agenda contra el Backend.
- [x] T-15.4 Recalcular jornadas en Profesionales.
- [x] T-15.5 Purga solo para ADMIN.
- [ ] T-15.6 Prueba por el túnel: XML de mañana aparece en la parrilla;
  subirlo otra vez no crea citas nuevas; XML de un día pasado pide
  confirmación y luego se carga. **Falta:** la contraseña de `admin`.

## Criterios de aceptación

1. Subir el reporte muestra el título, mensaje y tono del Backend, los avisos
   aparte y los rechazos por fila; la parrilla se recarga sola.
2. Un archivo de un día pasado pregunta con el mensaje y las fechas, y al
   confirmar se carga.
3. "Recalcular jornadas" lista "nombre: antes → después" y no deja mandar una
   sola fecha.
4. Un operador no ve "Anonimizar datos"; el administrador ve la vista previa
   antes de escribir la fecha.
5. `npm run verify` en verde.

## Riesgos

- Formato real de `errors` y `before`/`after` del recálculo (jornada en
  inglés o texto libre): el adaptador acepta ambos y muestra el valor tal
  cual si no lo reconoce.
