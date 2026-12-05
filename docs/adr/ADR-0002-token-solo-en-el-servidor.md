# ADR-0002 — El token del Backend no llega al navegador

Fecha: 5-dic-2026. Estado: aceptada.

## Contexto

VibetelFrontEnd guarda el token del Backend en la sesión de Auth.js y lo copia
a `session.accessToken`, que lee el navegador. Cada pantalla arma
`Authorization: Bearer ${session.accessToken}` con axios, y el socket lo manda
en `auth: { token }`.

En un sistema de hospital con equipos compartidos, un token legible desde
JavaScript queda expuesto a cualquier script inyectado (XSS).

## Decisión

- Se adopta el patrón de Vibetel: Credentials contra el Backend y el token del
  Backend en el JWT de Auth.js.
- Cambio: el token se queda en la cookie cifrada (`httpOnly`). El callback
  `session` **no** lo copia.
- Las peticiones del navegador van a `/api/*` del mismo origen. `proxy.ts` lee
  el token con `getToken` y lo pone como Bearer hacia `TURNOS_API_URL`.
- El servidor del Frontend usa `tokenDeLaSesion()` (`lib/backend/servidor.ts`).

## Consecuencias

- No hace falta CORS en el Backend ni exponer su URL.
- Todo el tráfico de la API pasa por el servidor del Frontend: una latencia
  extra (pequeña, misma red).
- WebSockets necesitará un ticket corto emitido por el Backend (SPEC-05).
