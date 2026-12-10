# SPEC-28 — Audio de la voz desde el servidor

Estado: en progreso (9-dic-2026). Corresponde a la SPEC-23 del Backend.
Alcance: `lib/contratos/voz-del-llamado.ts` y `televisores.ts`, `proxy.ts`,
`lib/voz/backend.ts`, `app/pantalla/motores-de-voz.ts`,
`useVozDelTelevisor.ts`, `PantallaEnVivo.tsx`, `PantallaConSesion.tsx`,
`app/tv/TvCliente.tsx`, `app/admin/ajustes/` (Voz del llamado).
Contrato con el Backend: cambia (ver "Contrato").

## Problema

Con SPEC-26 el televisor dice `voice.text` con su propia voz. Un Android sin
voz en español no dice nada (solo campana), y cada sala oye una voz
distinta. El Backend ahora genera el audio con Piper.

## Hallazgos

- `app/pantalla/motores-de-voz.ts` ya tiene el motor `servidor` (descarga con
  corte de 9 s, `MS_CORTE_SERVIDOR`, y precarga), pero apuntaba a
  `/api/pantallas/voz/*` del monolito y `useVozDelTelevisor.ts` lo filtraba
  ("el Backend aún no lo da").
- `proxy.ts` solo pone el token del televisor en `board` y `stream`.

## Propuesta

1. El motor `servidor` pide `GET /api/screens/voice/:id` en `/tv` (token del
   televisor por la cookie, lo pone `proxy.ts`) y
   `GET /api/tickets/board/voice/:id` en `/pantalla` (Bearer del personal).
   Solo los llamados con `voice.id` del servidor lo usan.
2. `fetch` → `blob()` → `URL.createObjectURL` → `new Audio(url)` con
   `voice.volume`; la URL se libera al terminar. Campana antes si `voice.bell`.
3. 503, 404, 400/401/403 o 9 s sin respuesta: se dice `voice.text` con la voz
   del equipo (Android o navegador). Una respuesta de error no se vuelve a
   pedir para ese `voice.id`; 400/401/403 se registran (sin el texto).
4. El audio se pide en cuanto llega el evento, aunque otro esté sonando
   (precarga); la cola sigue diciendo uno a la vez.
5. Ajustes → Voz del llamado: lee `serverVoice` (solo lectura, nunca se
   manda). Si `available` es `false`: "La voz del servidor no está
   instalada; cada televisor usa la suya."
6. Botón "Escuchar" (ejemplo) y uno por fila de "Cómo se dice cada
   consultorio": `POST /api/settings/voice/listen[?officeId=]` con lo que hay
   en pantalla (sin `version`). 503 avisa "La voz del servidor no está
   disponible" y lo dice con `speechSynthesis`; otros errores muestran su
   `message`.

No cambia: el canal, la regla de una vez por `voice.id`, `voice.test` que
suena siempre, la cola.

## Contrato

```
GET  /api/screens/voice/:id          Bearer del televisor  -> bytes (audio/mpeg|ogg|wav)
GET  /api/tickets/board/voice/:id    Bearer del personal   -> bytes
POST /api/settings/voice/listen[?officeId=]  VoiceSettings -> bytes (no-store)
GET  /api/settings/voice  + serverVoice: { available, format, genders }
```

## Tareas

- [x] T-28.1 Motor `servidor` con las rutas nuevas, token del televisor en
      `proxy.ts`, respaldo y precarga.
- [x] T-28.2 Ajustes: `serverVoice`, aviso y botones "Escuchar".
- [ ] T-28.3 Prueba por el túnel (pasos 1-4 de la guía del Backend).

## Criterios de aceptación

1. "Escuchar" suena en el navegador con la voz del servidor; en una fila de
   consultorio, con ese consultorio.
2. "Probar en los TV" y un llamado real suenan con el audio del servidor en
   `/tv` y `/pantalla`; "Repetir" vuelve a sonar.
3. Con un id inventado (404) o sin red para el audio, el televisor dice el
   texto con su propia voz.
4. `npm run verify` en verde.

## Fuera de alcance

La APK (`android-pantalla/`): el WebView usa el mismo `new Audio`.
