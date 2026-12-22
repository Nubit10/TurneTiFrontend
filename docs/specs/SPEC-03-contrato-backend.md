# SPEC-03 — Contrato con el Backend externo

Estado: **activa** (5-dic-2026). Inventario inicial tomado de las rutas que
tenía el monolito antes de SPEC-01 (`git show 2b47276 -- app/api`). Alcance:
todo lo que el Frontend pide al Backend.

## Regla

El Frontend consume el Backend **solo** por este contrato. Cambiar de Backend
es **solo** cambiar `TURNOS_API_URL`. Ningún cambio de ruta, cuerpo o respuesta
se hace solo en el Frontend: se acuerda, se anota aquí y se actualizan los tipos
de `lib/contratos/`.

## Transporte

- El navegador llama a `/api/*` en el mismo origen del Frontend.
- `proxy.ts` reenvía `/api/*` (menos `/api/auth/*`) a `TURNOS_API_URL` con:
  - `Authorization: Bearer <token>` sacado de la cookie cifrada de Auth.js.
    Si el navegador manda su propio `Authorization`, se descarta.
  - `x-forwarded-host` y `x-forwarded-proto`.
  - Las cookies del navegador tal cual, para las cookies propias del Backend:
    `turnos_consultorio` (PIN del médico) y la sesión del televisor.
- Los cambios (`POST`, `PUT`, `PATCH`, `DELETE`) desde otro origen se rechazan
  con `403` antes de salir.
- Los Server Components usan `lib/backend/servidor.ts` (`pedirAlBackend`).

## Errores (formato común)

| Código | Cuerpo | Qué hace el Frontend |
| --- | --- | --- |
| `400` / `422` | `{ error: string }` | Muestra `error` tal cual |
| `401` | `{ error }` o `{ codigo: 'sesion_inactiva' }` | Sesión caída: vuelve al login (o al PIN en consultorio) |
| `403` | `{ error }` | Muestra `error` |
| `404` | `{ error }` | Muestra `error` |
| `409` | `{ error, ... }` | Conflicto de estado: el cuerpo trae el estado real (`ErrorApi.cuerpo`) |
| `429` | `{ error }` + `Retry-After` | Espera y reintenta (`lib/api/reintento.ts`) |
| `5xx` / red | — | "Sin conexión con el servidor" (`lib/api/cliente.ts`) |

## Autenticación (nuevo, lo define este Frontend)

Tipos en `lib/contratos/autenticacion.ts`.

| Ruta | Método | Cuerpo | Respuesta |
| --- | --- | --- | --- |
| `/api/auth/login` | POST | `{ usuario, password }` | `200 { token, expiraEn, usuario: { id, nombre, usuario, rol, area, secciones, esDemostracion } }` · `401` · `429 { codigo: 'cuenta_en_espera' \| 'origen_en_espera' }` · `503` |
| `/api/auth/logout` | POST | — (Bearer) | `204` |

Lo llama solo el servidor del Frontend (Auth.js). En el navegador,
`/api/auth/*` es de Auth.js y **no** llega al Backend.

## Canales en vivo (SSE)

`text/event-stream`. Eventos: `EventoTurno` (`lib/contratos/eventos-en-vivo.ts`).

| Ruta | Quién escucha | Sesión |
| --- | --- | --- |
| `/api/turnos/stream` | Panel de funcionarios | Bearer |
| `/api/pantallas/stream` | Televisor / pantalla | Cookie del televisor |
| `/api/consultorio/stream` | Pantalla del médico | Cookie `turnos_consultorio` |

La migración a WebSockets (patrón Vibetel, socket.io) está en SPEC-05.

## Inventario de rutas REST

Métodos tal como los exportaba cada `route.ts` del monolito (generado desde git). Los cuerpos y respuestas los fijan
hoy los tipos de `lib/turnos/types.ts`, `lib/contratos/*` y los `*/repository.ts`
que quedaron como DTO.

| Ruta | Métodos |
| --- | --- |
| `/api/consultorio/actividad` | POST |
| `/api/consultorio/llamar-siguiente` | POST |
| `/api/consultorio/sesion` | DELETE |
| `/api/consultorio/stream` | GET |
| `/api/consultorio/turnos/:turnoId/atendido` | POST |
| `/api/consultorio/turnos/:turnoId/ausente` | POST |
| `/api/consultorio/turnos/:turnoId/confirmar-cierre` | POST |
| `/api/consultorio/turnos/:turnoId/llamar-de-la-fila` | POST |
| `/api/consultorio/turnos/:turnoId/llamar` | POST |
| `/api/consultorio/turnos/:turnoId/repetir` | POST |
| `/api/consultorio` | GET |
| `/api/cuenta/contrasena` | POST |
| `/api/fondos` | GET POST DELETE |
| `/api/marca/logo` | GET (quitada en SPEC-29: `/api/brand`) |
| `/api/marca` | GET POST PUT DELETE (quitada en SPEC-29) |
| `/api/medico/pin` | GET POST |
| `/api/pantallas/:id/grupo` | PUT |
| `/api/pantallas/:id` | PATCH DELETE |
| `/api/pantallas/demostracion/salir` | POST |
| `/api/pantallas/demostracion` | GET POST |
| `/api/pantallas/estado` | GET |
| `/api/pantallas/grupos/:id/pin-general` | POST |
| `/api/pantallas/grupos/:id/pin` | POST |
| `/api/pantallas/grupos/:id/presentacion` | GET PUT |
| `/api/pantallas/grupos/:id` | PATCH |
| `/api/pantallas/grupos/aviso` | GET |
| `/api/pantallas/grupos` | GET POST |
| `/api/pantallas/ingresar` | GET POST |
| `/api/pantallas/pin` | POST |
| `/api/pantallas/stream` | GET |
| `/api/pantallas/version` | GET |
| `/api/pantallas/voz/:id` | GET |
| `/api/pantallas/voz/prueba/audio` | POST |
| `/api/pantallas/voz/prueba` | POST |
| `/api/pantallas` | GET |
| `/api/profesionales/:id/pin` | POST PUT PATCH DELETE |
| `/api/profesionales/pines` | GET |
| `/api/seguridad/bloqueos-de-pin/historial` | GET |
| `/api/seguridad/bloqueos-de-pin` | GET POST |
| `/api/seguridad/red-del-hospital` | GET POST DELETE |
| `/api/turnos/:id/atendido` | POST |
| `/api/turnos/:id/ausente` | POST |
| `/api/turnos/:id/repetir` | POST |
| `/api/turnos/agenda/:id` | PATCH DELETE |
| `/api/turnos/agenda/horario` | GET |
| `/api/turnos/agenda/medicos-destino` | GET |
| `/api/turnos/agenda` | GET POST |
| `/api/turnos/catalogo/actividad` | GET |
| `/api/turnos/catalogo/nombres` | GET |
| `/api/turnos/cierres-sin-registrar` | GET DELETE |
| `/api/turnos/citas/:id/profesional` | POST |
| `/api/turnos/citas/importar` | POST (Backend: `/api/appointments/import`, SPEC-15) |
| `/api/turnos/citas/llegada` | POST |
| `/api/turnos/citas/purga` | GET POST (Backend: `/api/appointments/purge`, SPEC-15; recálculo: `POST /api/professionals/shifts/recalculate`) |
| `/api/turnos/citas` | POST |
| `/api/turnos/configuracion` | GET PUT |
| `/api/turnos/consultorio-temporal/:id` | DELETE |
| `/api/turnos/consultorio-temporal` | GET |
| `/api/turnos/especialidades/:id` | PATCH DELETE |
| `/api/turnos/especialidades/por-profesional` | GET |
| `/api/turnos/especialidades` | GET POST |
| `/api/turnos/estadisticas` | GET |
| `/api/turnos/historial` | GET |
| `/api/turnos/historico` | GET |
| `/api/turnos/llamar-siguiente` | POST |
| `/api/turnos/modulos/:id` | PATCH |
| `/api/turnos/modulos/ocupacion` | GET |
| `/api/turnos/modulos/unificar` | GET POST |
| `/api/turnos/modulos` | GET POST |
| `/api/turnos/pantalla` | GET |
| `/api/turnos/pendientes` | GET |
| `/api/turnos/profesionales/:id/consultorio-habitual` | GET POST |
| `/api/turnos/profesionales/:id/consultorio-temporal` | POST |
| `/api/turnos/profesionales/:id/especialidades` | GET PUT |
| `/api/turnos/profesionales/:id/programas` | GET PUT |
| `/api/turnos/profesionales/:id` | PATCH |
| `/api/turnos/profesionales/jornadas` | GET POST |
| `/api/turnos/profesionales` | GET POST |
| `/api/turnos/programas/:id` | PATCH DELETE |
| `/api/turnos/programas/por-profesional` | GET |
| `/api/turnos/programas` | GET POST |
| `/api/turnos/reglas-de-cierre` | GET PUT |
| `/api/turnos/servicios/:id` | PATCH DELETE |
| `/api/turnos/servicios` | GET POST |
| `/api/turnos/simulacion` | POST GET DELETE |
| `/api/turnos/stream` | GET |
| `/api/turnos/ventanilla` | POST |
| `/api/usuarios/:id` | PATCH |
| `/api/usuarios` | GET POST |
| `/api/version` | GET |

> Se verifica contra el Backend real en la tarea T-03.1: el Backend puede
> nombrar distinto alguna ruta.

## Pendiente (bloquea T-03.1)

1. **URL y repositorio del Backend externo.** El usuario confirmó que existe,
   pero no se ha indicado dónde está. Sin eso no se puede verificar el contrato.
2. **Login y logout** (`/api/auth/login`, `/api/auth/logout`): los define este
   Frontend. Hay que confirmar que el Backend los expone así o adaptar
   `lib/auth.ts`.
3. **Lectura pública del modo de acceso de médicos.** El login y `/medico` no
   tienen sesión y asumen `PIN` (`lib/backend/configuracion.ts`). Si el Backend
   agrega otro modo, debe dar una lectura pública.
4. **Bearer en rutas que hoy usan cookie.** El monolito leía la cookie de
   Auth.js. El Backend debe aceptar `Authorization: Bearer`.

## Criterios de aceptación

1. Cada ruta de la tabla responde en el Backend con el mismo método.
2. Login, logout y `401` se comportan como dice la tabla de autenticación.
3. Los tres canales SSE entregan `EventoTurno` a través del proxy.
4. `npm run verify` en verde.

## Servicios, programas y especialidades (6-dic-2026)

Conectados en `/admin/servicios`: `/api/services`, `/api/programs`,
`/api/specialties`. Detalle y reglas en `SPEC-07-programas-y-especialidades.md`
y `lib/contratos/catalogo-de-servicios.ts`.

## Sin códigos ni números de turno (21-dic-2026)

El Frontend no lee `code`, `nextCode`, `ticketCode`, `prefix`, `nextNumber` ni el
`number` y `label` del turno. A las personas se les llama por `patientName` y el
turno se reconoce por `ticketId`. Tabla de cambios en
`SPEC-48-sin-codigos-ni-numeros-de-turno.md`. El `code` de los errores sigue igual.

## Rutas comprobadas por una prueba (21-dic-2026)

`tests/datos/rutas-del-backend.json` es la lista de rutas del Backend y
`tests/rutas-del-backend.test.mjs` compara contra ella todo `/api/...` del código.
Si el Backend agrega una ruta, se agrega a la lista (SPEC-49).
