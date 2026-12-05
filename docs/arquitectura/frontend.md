# Arquitectura del Frontend

Referencia técnica: `C:\Users\Jesus\Music\DIGITURNOS\VibetelFrontEnd-main`
(solo lectura). Este documento dice qué patrones de Vibetel se adoptaron, cuáles
se ajustaron y por qué.

## Qué es este proyecto

**Solo Frontend.** Next.js 16 (App Router) + React 19 + TypeScript estricto +
Tailwind 3. No tiene base de datos, ni Prisma, ni migraciones, ni lógica de
negocio del servidor. Todo dato sale del **Backend externo** por REST
(`TURNOS_API_URL`) y de sus canales en vivo. El contrato está en
`docs/specs/SPEC-03-contrato-backend.md`.

## Capas

```
app/                  Rutas (páginas). page.tsx = Server Component delgado:
                      sesión, permisos de ruta y datos iniciales. *Client.tsx
                      = interacción.
app/actions/          Server Actions SOLO de sesión (cerrar sesión, actividad).
app/api/auth/         Auth.js (único route handler que queda).
components/ui/        Componentes reutilizables sin dominio (Modal, Button...).
components/<dominio>/ Componentes de un dominio (citas, admin, layout...).
lib/backend/          Cliente REST del Backend para el SERVIDOR (server-only).
lib/api/              Cliente REST para el NAVEGADOR (`pedir`, errores, reintentos).
lib/contratos/        Tipos (DTO) que comparte el contrato con el Backend.
lib/<dominio>/        Tipos y reglas puras de presentación (sin red, sin Node).
lib/hooks.ts          Hooks de datos y del canal en vivo.
proxy.ts              Puerta hacia el Backend (ver "Conexión").
types/                Aumentos de tipos (next-auth).
```

Reglas:

1. Nada en `app/` ni `components/` importa `lib/backend/*` desde un componente
   de cliente: es `server-only` y el build falla si se intenta.
2. `lib/<dominio>/` es TypeScript puro: sin `fetch`, sin `node:*`, sin React.
   Se puede probar con `node --test` sin red.
3. Un tipo que viaja por la red vive en `lib/contratos/` (o en los
   `*/repository.ts` y `lib/turnos/types.ts` heredados, que ya son DTO). Nunca
   se importa un tipo desde un módulo con lógica del servidor.
4. Un componente no llama a `fetch` directo: usa `pedir` (`lib/api/cliente.ts`)
   o un hook de `lib/hooks.ts`.

## Conexión con el Backend (REST)

| Desde | Cómo | Token |
| --- | --- | --- |
| Navegador (`'use client'`) | `pedir('/api/...')` mismo origen | Lo pone `proxy.ts` |
| Server Component / Action | `pedirAlBackend('/api/...')` (`lib/backend/servidor.ts`) | `tokenDeLaSesion()` |
| Auth.js (login) | `pedirAlBackend(RUTA_LOGIN_BACKEND, { token: null })` | — |

`proxy.ts` reescribe `/api/*` (menos `/api/auth/*`) a `TURNOS_API_URL`,
descarta el `Authorization` que traiga el navegador y pone el Bearer de la
sesión. Así:

- no hace falta CORS ni exponer la URL del Backend;
- el token **no** está al alcance del JavaScript de la página;
- las cookies propias del Backend (PIN del médico, televisor) quedan en el
  dominio del Frontend;
- el SSE pasa en streaming.

**Ajuste sobre Vibetel:** allí cada pantalla arma `axios` con
`Authorization: Bearer ${session.accessToken}` y el token va en la sesión del
cliente. Aquí el patrón es el mismo (token del Backend en la sesión de Auth.js,
Bearer hacia el Backend), pero centralizado en una sola puerta y sin exponer el
token. Ver `docs/adr/ADR-0002-token-solo-en-el-servidor.md`. No se usa `axios`:
`fetch` ya cubre todo y el cliente existente (`lib/api/cliente.ts`) traduce
errores, cancelaciones y tiempos.

## Autenticación y sesión

Patrón de Vibetel (`src/auth.config.ts`): Auth.js v5 con `Credentials` que
delega en el Backend.

1. `LoginClient` envía usuario y contraseña a Auth.js (`lib/auth-ingreso.ts`).
2. `authorize` (`lib/auth.ts`) llama `POST /api/auth/login` del Backend.
3. El JWT de Auth.js guarda `accessToken` y `expiraEn` del Backend, más rol,
   área y secciones para pintar el menú.
4. La sesión del navegador (`useSession`/`auth()`) lleva el usuario, **no** el
   token.
5. `jwt` corta la sesión si vence el token del Backend, si pasa el tope de
   12 h o si hay inactividad (`lib/seguridad/sesion-personal.ts`).
6. Al cerrar sesión se llama `POST /api/auth/logout` (mejor esfuerzo).

Los errores del login que distingue la pantalla: credenciales inválidas,
cuenta en espera, origen en espera, Backend no disponible, sin conexión.
Nunca se dice "contraseña incorrecta" si el Backend no respondió.

Los médicos (PIN) y los televisores (PIN del televisor) **no** usan Auth.js:
el Backend les pone su propia cookie, que pasa por el proxy.

## Tiempo real

Hoy: **SSE** (`EventSource`) a `/api/turnos/stream`, `/api/pantallas/stream`
y `/api/consultorio/stream`, consumido por `lib/hooks.ts` y
`lib/api/llamado-cliente.ts`, con reconexión y relectura al volver.

Vibetel usa **socket.io-client** en un store de zustand
(`store/reservation/*Websocket.store.ts`) con reconexión infinita, estado
`isConnected`/`isReconnecting` y un guard que bloquea la pantalla sin conexión.
De ahí se adopta ya: estado de conexión visible (`IndicadorConexion`),
reconexión automática y guard por pantalla. El cambio de transporte a
WebSockets depende del Backend: SPEC-05.

## Manejo de errores

- `lib/api/cliente.ts`: `ErrorApi` (status + cuerpo), `PeticionCancelada` (no
  es error), mensajes en español para red caída y tiempo agotado.
- `lib/backend/servidor.ts`: `ErrorDelBackend` y `BackendNoDisponible`.
- Pantallas: `error.tsx` por segmento, `PantallaDeError`, toasts (`sileo`).
- Un `401` en una pantalla con sesión lleva al login; en consultorio, al PIN.

## Variables de entorno

`.env.example` es la lista completa. Solo `TURNOS_API_URL` y
`NEXTAUTH_SECRET` son obligatorias.

## Calidad

`npm run verify` = lint (0 avisos) + typecheck + pruebas (`node --test`) +
build. Ninguna tarea se cierra con `verify` en rojo.
