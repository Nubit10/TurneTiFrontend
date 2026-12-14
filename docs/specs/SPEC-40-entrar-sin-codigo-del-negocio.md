# SPEC-40 — Entrar sin el código del negocio

Estado: en progreso (conectada; falta la prueba por el túnel con `admin.prueba`).
Origen: SPEC-37 del Backend («Entrar sin el código del negocio»). Aquí es
SPEC-40 porque SPEC-37 ya es Integraciones.

Se suma a SPEC-23/SPEC-34 (televisores) y SPEC-19 (médico). Solo cambia lo
que se dice aquí.

## Qué

1. **Televisor sin vincular (`/tv`).** Ya no se escribe nada en él. Pide
   `POST /api/screens/pairing` (con `X-Device-Id`) y muestra el código de 6
   dígitos partido en dos (`482 193`), un QR a
   `<origen>/televisores/vincular?codigo=482193`, el texto «Abre el panel →
   Salas → Vincular televisor» y la cuenta atrás hasta `expiresAt`. Pregunta
   `GET /api/screens/pairing/:id` (`X-Pairing-Secret`) cada 3 s:
   `waiting` sigue, `expired` o 404 piden otro sin avisar, `linked` pasa a la
   cartelera. Pide el siguiente 20 s antes de vencer y cambia el número al
   llegar (sin parpadeo). 429 espera `Retry-After`. Sin red, al volver pide
   uno nuevo. `pairingId` y `secret` solo en memoria. Antes de vincular, la
   marca de fábrica (Turnetix). Se quita la pantalla de código del negocio +
   PIN de 3 dígitos.
2. **El token no llega a la página (ADR-0002).** `proxy.ts` deja pasar
   `POST /api/screens/pairing` sin token; en
   `GET /api/screens/pairing/:id` con `linked` guarda `token` en la cookie
   `turnos_televisor` y al navegador le da la respuesta sin él.
3. **Panel → Televisores.** «Vincular televisor» en cada sala:
   `POST /api/rooms/:roomId/screens/pair { code, name, showAll, coverage }`.
   «Cambiar aparato» en el editor: `POST /api/screens/:id/pair { code }`.
   Campo de 6 casillas grandes (solo dígitos, autoavance, pegar `482 193` o
   `482-193`). Confirmación con `device.agent` / `device.ip`. 400 con el
   mensaje del servidor junto al campo (con nombre repetido, el código no se
   gasta); 429 con la espera. El PIN de 3 dígitos queda como «Solo para
   televisores viejos» (plegado), hasta el 2026-12-28.
4. **Ruta del QR `/televisores/vincular?codigo=`.** Sin sesión, al login y de
   vuelta (`callbackUrl`). Con sesión: el código ya puesto; se elige sala +
   nombre, o un televisor existente para «Cambiar aparato».
5. **Médico (`/medico`).** Un solo campo «Tu PIN» `AAA-999999`: acepta
   `jpg482193`, `JPG-482193`, `JPG 482193`; mayúsculas al escribir y guion
   tras la 3.ª letra; teclado de letras para las 3 primeras y numérico
   después. `POST /api/doctor/session { pin }`. Sin campo de código del
   negocio. Si el campo trae solo 6 dígitos (PIN viejo), debajo «¿Tienes un
   PIN viejo? Escribe el código del hospital» y se manda
   `{ pin, businessCode }`. Antes de entrar, marca de fábrica; al entrar, el
   logo y nombre de `business`. `GET /api/doctor/session/lock` sin
   `businessCode`.
6. **PIN de médicos.** `pin.format` `v1`/`v2`, valor con guion. Sin
   «Escribir PIN a mano» (el `PUT` da 410). `v1` marcado «PIN viejo» con
   «Cambiar al PIN nuevo»; arriba «Generar los PIN nuevos»
   (`POST /api/professional-pins/upgrade`, confirma antes: cierra la sesión
   de esos médicos y su PIN viejo deja de servir). Botón «Imprimir» (tarjeta
   con nombre y PIN).

Cada petición del televisor se corta a los 15 s (un túnel caído no deja el
código sin renovar). La muestra sin Backend (`/muestra-televisores`) acepta
cualquier código de 6 dígitos salvo `000000` (para ver el 400).

Lógica pura: `lib/qr/codificar.ts`, `lib/pantallas/vinculacion.ts` (código de 6 dígitos, estado
del emparejamiento, dispositivo) y `lib/consultorio/pin-nuevo.ts` (formato
del PIN v2 al escribir, PIN viejo). Contrato en
`lib/contratos/televisores.ts`, `salas.ts` y `consultorio-del-medico.ts`.

## Tareas

- T-40.1 Lógica pura y contrato (pruebas). Hecha.
- T-40.2 Proxy: emparejamiento sin token y token a la cookie. Hecha.
- T-40.3 `/tv` con código y QR. Hecha.
- T-40.4 Panel: Vincular televisor, Cambiar aparato y `/televisores/vincular`. Hecha.
- T-40.5 `/medico` solo con el PIN. Hecha.
- T-40.6 PIN de médicos v2. Hecha (sin verla a la vista: pide `admin`).
- T-40.7 Prueba por el túnel (pasos 1-5 de la guía del Backend: `/tv` con
  código y QR, vincular en ≤ 3 s, «Cambiar aparato» devuelve el primero al
  código, código inventado → 400, «Generar los PIN nuevos» y entrar con el
  PIN en minúsculas sin guion). **Bloqueada:** falta la contraseña de
  `admin.prueba`.

## Decisiones abiertas

- D-1: el QR se dibuja con un codificador propio (`lib/qr/codificar.ts`,
  modo byte, corrección M); no se sumó ninguna dependencia. La prueba lo lee
  de vuelta (formato, Reed-Solomon y texto). Falta escanearlo con un celular
  real en la prueba por el túnel.
- D-2: el 2026-12-28 se quitan el PIN de 3 dígitos del panel y el campo del
  PIN viejo del médico (el Backend responde 410).
