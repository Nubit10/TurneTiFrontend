# SPEC-23 — Televisores de la sala contra el Backend

Estado: en progreso (9-dic-2026). Corresponde a la SPEC-20 del Backend.
Alcance: `lib/contratos/televisores.ts`, `lib/pantallas/televisores-del-backend.ts`,
`proxy.ts`, `app/tv/` (`TvCliente`, `IngresoConPin`, `id-del-equipo.ts`),
`app/pantalla/PantallaEnVivo.tsx` y `leer-foto.ts`,
`app/admin/pantallas/PantallasClient.tsx` (pestaña Televisores de Ajustes),
`lib/tiempo-real/mensajes.ts`, `lib/seguridad/equipos-bloqueados.ts`,
`components/pin/useEsperaDePin.ts` y `useCodigoDelNegocio.ts`.

## Problema

El panel de televisores y la app del televisor (`/tv`) usaban rutas del
monolito (`/api/pantallas/*`, grupos de televisores, PIN de demostración) que
el Backend no tiene. Sin ellas, ningún televisor se podía vincular ni mostraba
la cartelera.

## Contrato (Backend)

Panel (sección `screens`, Bearer del personal): `GET /screens` →
`{ screens[], pin | null }`; `POST /screens/pin` → `{ pin, createdAt }`;
`PATCH /screens/:id { name }` (400 nombre vacío o > 60, 404);
`DELETE /screens/:id` → `{ ok: true }` (404). Bloqueo del televisor en
"Equipos bloqueados" con `gate: "screen"`.

App del televisor: `GET /screens/link?businessCode=` (`X-Device-Id`) →
`{ blocked, until?, message? }`; `POST /screens/link { businessCode, pin }`
(`X-Device-Id`) → 201 `{ token, name }`, 401 (mismo mensaje para PIN malo y
código inexistente), 429 (`Retry-After`). `GET /screens/board` (como
`/tickets/board`) y `GET /screens/stream` (como SPEC-18) con el Bearer del
televisor. `screen.unlinked` por el canal o 401 `screen_unlinked` → volver al
PIN. `GET /screens/app-version` (pública).

## Diseño

- **El token del televisor no llega a la página (ADR-0002).** El Backend
  propone guardarlo en `localStorage`; aquí lo guarda `proxy.ts` como con el
  médico: `POST /api/screens/link` lo hace la puerta, el token queda en la
  cookie `turnos_televisor` (`HttpOnly`, `SameSite=Strict`, solo
  `/api/screens`, 400 días, el tope del navegador) y la página recibe solo
  `{ name }`. `board` y `stream` salen con ese Bearer; el panel
  (`/api/screens`, `/pin`, `/:id`) sigue con el del personal. Sin cookie,
  `board`/`stream` responden 401 `screen_not_linked` sin ir al Backend.
  `DELETE /api/screens/link` lo responde la puerta y borra la cookie.
- `/tv` arranca por la cartelera (`PantallaEnVivo` con `/api/screens/board`,
  `/api/screens/stream`, `leerFotoDelBackend` y `canalDelBackend`). Un 401
  (foto o canal) o `screen.unlinked` → borra la cookie y muestra el PIN. Otro
  fallo (red, 5xx, 503 con `Retry-After`) no desvincula: queda la última
  cartelera (también la guardada sin red) y reintenta.
- PIN: código del negocio (se recuerda en el equipo, por defecto
  `TURNOS_CODIGO_DEL_NEGOCIO`) y PIN de 3 dígitos con el teclado de la
  pantalla (control remoto: números, flechas y OK; flecha arriba desde la
  primera fila lleva al código). Al abrir pregunta el bloqueo con
  `X-Device-Id`; bloqueado → mensaje y cuenta atrás, teclado apagado. 201 →
  "Televisor vinculado. Este es el {name}" 3,5 s y la cartelera. 401 →
  mensaje tal cual. 429 → espera `Retry-After`.
- `X-Device-Id`: 32 hex al azar (`crypto.getRandomValues`, sirve sin https)
  en `localStorage` (`turnos-tv-equipo`).
- Panel: PIN en grande junto al código del negocio, "Crear PIN" si no hay,
  "Cambiar PIN" con aviso (los vinculados siguen). Lista con estado,
  última conexión y versión; renombrar (1-60) y desvincular con
  confirmación; 404 → mensaje y relee. "Actualizar" relee (no hay sondeo).
- Equipos bloqueados: `gate: "screen"` se ve como "Televisor {code}".

## Tareas

- [x] T-23.1 Contrato, traducción pura y pruebas (lista, nombre, id del
  equipo, bloqueo, 429, `screen.unlinked`, puerta "Televisor").
- [x] T-23.2 `proxy.ts`: vinculación con cookie `HttpOnly`, Bearer del
  televisor en `board`/`stream`, olvido (6 pruebas).
- [x] T-23.3 App del televisor: PIN con código del negocio, `X-Device-Id`,
  cartelera y canal del Backend, vuelta al PIN.
- [x] T-23.4 Panel Televisores contra `/api/screens` y "Televisor" en Equipos
  bloqueados.
- [ ] T-23.5 Prueba por el túnel (pasos 1-5 de la guía del Backend).

## Criterios de aceptación

1. Sin PIN el panel ofrece "Crear PIN"; creado, se ve en grande.
2. Otra ventana en `/tv` con `hospital-chinu` y el PIN pasa a la cartelera y
   el panel la muestra conectada al pulsar "Actualizar".
3. Un llamado aparece solo en la cartelera del televisor.
4. 4 PIN malos → bloqueo con cuenta atrás; sale en Equipos bloqueados como
   Televisor y se desbloquea.
5. Renombrar funciona; desvincular devuelve la ventana del televisor al PIN
   en el acto.

## Decisiones abiertas

- D-1 `TurnosTV/<versión>` en el `User-Agent` y el aviso de
  `/screens/app-version` son de la APK (`android-pantalla/`, sin spec
  propia): no se tocaron. ¿Se hace una spec para la APK?

## Fuera de alcance

Grupos de televisores y PIN de demostración (rutas del monolito; el Backend
no los tiene). Sus componentes en `app/admin/pantallas/` quedan sin usar en el
panel real. La pestaña de la cuenta de demostración no cambió.
