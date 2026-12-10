# SPEC-05 — Tiempo real: SSE o WebSockets

Estado: reemplazada por SPEC-21 (8-dic-2026): D-1 resuelta, el Backend usa
SSE (`/api/realtime/stream`, `/api/doctor/stream`). Estado anterior: propuesta (5-dic-2026). Alcance: `lib/hooks.ts`,
`lib/api/llamado-cliente.ts`, `app/pantalla/*`, `app/consultorio/*`,
`components/ui/IndicadorConexion.tsx`. Contrato: canales en vivo de SPEC-03.

## Problema

El Frontend escucha tres canales SSE (`/api/turnos/stream`,
`/api/pantallas/stream`, `/api/consultorio/stream`). La referencia de
arquitectura (Vibetel) usa socket.io-client con un store por canal, reconexión
infinita y un guard de conexión.

## Hallazgos

- SSE ya funciona a través de `proxy.ts` y tiene reconexión, relectura al
  volver y aviso sin red.
- Pasar a WebSockets solo tiene sentido si el Backend expone socket.io (o WS).
  Hoy no se sabe (SPEC-03, pendiente 1).
- socket.io necesita el token en el cliente (`auth: { token }`). Con ADR-0002
  el token no está en el navegador: haría falta un ticket corto de conexión
  emitido por el Backend.

## Decisiones pendientes

- D-1: ¿El Backend expone WebSockets? Si no, se queda SSE.
- D-2: Si sí, ¿ticket de conexión de un solo uso, o exponer el token?
  Recomendación: ticket (`POST /api/tiempo-real/ticket` → `{ ticket, expiraEn }`).

## Tareas

- [ ] T-05.1 Confirmar con el Backend (D-1).
- [ ] T-05.2 Si WS: `lib/tiempo-real/` con un store por canal (patrón Vibetel:
  `isConnected`, `isReconnecting`, `reconnectionAttempt`) detrás de la misma
  interfaz que hoy usa `lib/hooks.ts`, para no tocar las pantallas.
- [ ] T-05.3 Guard de conexión por pantalla (patrón `SocketConnectionGuard`).

## Criterios de aceptación

1. Un llamado aparece en el televisor en menos de 1 s.
2. Al cortar la red, la pantalla lo dice y se reconecta sola.
3. Las pantallas no cambian su código al cambiar de transporte.
