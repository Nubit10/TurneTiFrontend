# SPEC-21 — Tiempo real contra el Backend (SSE)

Estado: en progreso (8-dic-2026). Corresponde a la SPEC-18 del Backend.
Reemplaza el transporte de SPEC-05 (D-1 resuelta: el Backend usa SSE, no
WebSockets). Alcance: `lib/tiempo-real/`, `lib/contratos/canal-en-vivo.ts`,
`lib/hooks.ts` (`useRecargaEnVivo`), `app/consultorio/useEscritorio.ts`,
`app/operador/admisiones/AdmisionesClient.tsx`, `next.config.js`.

## Problema

Las pantallas releían por reloj (consultorio cada 5 s) o escuchaban el canal
del monolito (`/api/turnos/stream`, eventos en español) que el Backend no
tiene. El Backend avisa por SSE qué cambió; cada pantalla debe releer su ruta
de siempre cuando le llega un aviso que le toca.

## Contrato (Backend)

| Puerta | Ruta | Token |
| --- | --- | --- |
| Personal (ADMIN/OPERATOR) | `GET /api/realtime/stream` | Bearer del personal |
| Médico | `GET /api/doctor/stream` | Bearer de la sesión del médico |

- Mensajes `id:` + `data: {"type": ...}`. El último `id` va en `Last-Event-ID`
  al reconectar. El primero trae `retry: 1000`.
- Control: `channel.ready { upToDate }`, `heartbeat` (20 s), `session.closed`
  (solo médico).
- Datos: `ticket.called { slot, repeated }`, `office.freed { officeId, seat }`,
  `queue.changed { serviceId, professionalId }`, `board.changed`,
  `settings.changed`, `day.changed`. Lo desconocido se ignora.
- El servidor cierra cada 4–6 min a propósito: se reconecta en silencio.
- Errores al abrir: 401 personal → login; 401 médico → PIN sin reintentar;
  403 → no se reabre; 503 → respetar `Retry-After` (15 s).

## Diseño

- El navegador abre `/api/realtime/stream` o `/api/doctor/stream` en su mismo
  origen; `proxy.ts` pone el Bearer (cookie de Auth.js o `turnos_medico`). El
  token nunca está en la URL ni en el JavaScript (ADR-0002). No se usa
  `EventSource` (no manda `Last-Event-ID` al rehacer el canal a mano): cliente
  propio sobre `fetch` (`lib/tiempo-real/canal.ts`), sin dependencia nueva.
- Los eventos del Backend se traducen al `EventoTurno` interno
  (`lib/tiempo-real/mensajes.ts`): las pantallas no cambian su código.
- Vigía: 65 s sin mensajes → se aborta y reconecta. Al volver la pestaña, si
  no llegó nada en 25 s, se rehace.
- `useRecargaEnVivo` usa el canal del personal: agrupa en 300 ms, relee con
  `channel.ready { upToDate: false }` y sin canal relee cada 15 s.
- `next.config.js`: `experimental.proxyTimeout: 70000` (Next corta un reenvío
  tras 30 s sin datos por defecto; el latido es cada 20 s).

## Tareas

- [x] T-21.1 Lector SSE y traductor de eventos puros, con pruebas.
- [x] T-21.2 Canal sobre `fetch` con `Last-Event-ID`, vigía, 401/403/503 y
  `session.closed`, con pruebas.
- [x] T-21.3 `useRecargaEnVivo` contra `/api/realtime/stream` (Turnos en
  curso, Citas, Historial, Operador) y Admisiones.
- [x] T-21.4 Consultorio contra `/api/doctor/stream`: sin la relectura de 5 s;
  relee con lo de su consultorio y su médico; sin canal, cada 15 s.
- [ ] T-21.5 Prueba por el túnel (pasos 1-8 de la guía del Backend).

## Criterios de aceptación

1. "Siguiente" en el consultorio actualiza "Turnos en curso" sin recargar.
2. Cortar la red 20 s: reconecta sola y aparece lo que pasó.
3. Cada 4–6 min el canal reconecta sin mensaje en pantalla.
4. Otro ingreso del mismo médico manda la primera pestaña al PIN al momento.
5. Ninguna URL de la pestaña Red lleva el token.

## Fuera de alcance

El televisor (`/pantalla`, `/tv`) sigue con su canal propio
(`crearCanalEnVivo`) hasta que el Backend lo tenga.
