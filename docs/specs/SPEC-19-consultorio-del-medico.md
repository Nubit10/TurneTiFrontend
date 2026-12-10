# SPEC-19 — Consultorio del médico contra el Backend

Estado: en progreso (8-dic-2026). Alcance: entrada con PIN (`/medico`),
pantalla del consultorio (`/consultorio`) y `proxy.ts`. Contrato con el
Backend: su SPEC-14 (entrada con PIN) y la pantalla del consultorio
(`/api/doctor/*`).

## Problema

La entrada con PIN y la pantalla del consultorio usaban rutas del monolito
(`/api/medico/pin`, `/api/consultorio/*`) que el Backend real no tiene. El
Backend ya entrega la sesión del médico (`POST /doctor/session`) y su
pantalla (`GET /doctor/desk` y las acciones `/doctor/tickets/*`).

## Propuesta

### Sesión del médico (token fuera del navegador)

1. `/medico` pide el **código del hospital** (se recuerda en el equipo; por
   defecto `TURNOS_CODIGO_DEL_NEGOCIO`) y el PIN. Envía
   `POST /api/doctor/session { businessCode, pin }`.
2. `proxy.ts` hace esa petición él mismo: guarda el `token` en la cookie
   `turnos_medico` (`HttpOnly`, `SameSite=Strict`, `path=/api/doctor`, 12 h) y
   al navegador le devuelve la respuesta **sin** el token (ADR-0002).
3. Toda otra `/api/doctor/*` sale con `Authorization: Bearer <token del
   médico>` (nunca el JWT del personal). `DELETE /api/doctor/session` además
   borra la cookie.
4. La espera por intentos fallidos se lee de
   `GET /doctor/session/lock?businessCode=` (`{ blockedUntil }`).

### Pantalla del consultorio

1. `GET /doctor/desk` al abrir, cada 5 s y después de cada acción.
2. Arriba: médico, consultorio y servicio. `outOfUse` con texto = aviso fijo
   y apaga llamar, repetir y volver a llamar.
3. **Paciente en atención** (`currentTicket`): código, nombre, hora de la
   cita, "Llegó tarde", veces llamado. Botones Repetir, Atendido, No se
   presentó.
4. **Fila** (`queue`) tal cual llega, con "Llamar siguiente".
5. **Agenda** (`agenda`) por grupos: En atención, En espera, No respondió,
   Atendidos, No han llegado. "Sin confirmar" = `ATTENDED` + `autoClosed`
   ("Cerrado al terminar la jornada" con `closedByEndOfDay`).
6. Panel al tocar una fila: En espera → Llamar. Sin confirmar → "¿El
   paciente entró a la consulta?" Sí vino / No vino (+ Volver a llamar si
   `recoverable`). Ausente → "¿Quieres volverlo a llamar?". Atendido a mano →
   "Ya lo atendiste. ¿Quieres volver a llamarlo?". `recallEndedAt` → "El
   plazo para volver a llamar terminó a las HH:MM".
7. Toda llamada con `openTicketId` lo manda siempre
   (`currentTicket?.id ?? null`).

### Respuestas especiales

| Respuesta | Qué se hace |
| --- | --- |
| `alreadyApplied: true` | Éxito, sin aviso de error |
| 409 `confirm_call` | Diálogo con `message` y los datos; al aceptar se repite la misma petición con `confirmedFor` |
| 409 `stale_screen` | Se muestra `message` y se recarga `desk` (sin reintentar) |
| 404 en `next` | "No hay pacientes en espera." (informativo) |
| 400/409 otros | `message` (el primero si es arreglo) y se recarga |
| 503 | "El sistema está ocupado. Vuelve a intentarlo." |
| 401 | Vuelve a `/medico` |

Lógica pura en `lib/consultorio/escritorio.ts` (con pruebas); tipos en
`lib/contratos/consultorio-del-medico.ts`.

## Contrato

| Ruta | Cuerpo | Respuesta |
| --- | --- | --- |
| `POST /doctor/session` | `{ businessCode, pin }` | 201 `{ token, ... }` · 401 `message` |
| `GET /doctor/session` | — | 200 la sesión (nombre del médico) |
| `DELETE /doctor/session` | — | 204 |
| `GET /doctor/session/lock?businessCode=` | — | 200 `{ blockedUntil }` |
| `POST /doctor/activity` | — | 204 |
| `GET /doctor/desk[?date=]` | — | 200 `{ professional, office, service, outOfUse, date, currentTicket, queue, agenda }` |
| `POST /doctor/tickets/next` | `{ openTicketId, confirmedFor? }` | 200 `{ ticket }` |
| `POST /doctor/tickets/:id/call` | `{ openTicketId, confirmedFor? }` | 200 `{ ticket, alreadyApplied }` |
| `POST /doctor/tickets/:id/repeat` | `{ timesCalledSeen }` | igual |
| `POST /doctor/tickets/:id/attended` | — | igual |
| `POST /doctor/tickets/:id/absent` | — | igual |
| `POST /doctor/tickets/:id/confirm-close` | `{ result: 'ATTENDED' \| 'ABSENT' }` | igual |
| `POST /doctor/tickets/:id/recall` | `{ openTicketId }` | igual |

## Tareas

- [x] T-19.1 Spec y contrato.
- [x] T-19.2 Adaptador puro y pruebas.
- [x] T-19.3 Sesión del médico en `proxy.ts` y `/medico` con código y PIN.
- [x] T-19.4 Pantalla del consultorio contra `/doctor/*`.
- [ ] T-19.5 Prueba final por el túnel (pasos 1-7 de la guía del Backend).
  **Falta:** un PIN de médico y citas de hoy con llegada.

## Criterios de aceptación

1. El token del médico nunca llega al JavaScript de la página.
2. La fila y la agenda se ven en el orden del Backend; se refrescan cada 5 s.
3. `confirm_call` pregunta y, al aceptar, llama con `confirmedFor`.
4. `stale_screen` avisa y recarga sin reintentar.
5. `npm run verify` en verde.
