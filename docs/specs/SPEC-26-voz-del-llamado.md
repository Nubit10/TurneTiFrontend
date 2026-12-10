# SPEC-26 — Voz del llamado contra el Backend

Estado: en progreso (9-dic-2026). Corresponde a la SPEC-22 del Backend.
Alcance: `lib/contratos/voz-del-llamado.ts`, `lib/voz/backend.ts` (nueva,
pura), `lib/tiempo-real/mensajes.ts`, `lib/cartelera/backend.ts` (`voiceId`),
`app/admin/ajustes/` (panel "Voz del llamado"), `app/pantalla/PantallaEnVivo.tsx`
y `useVozDelTelevisor.ts`, `lib/turnos/cola-de-voz.ts`.

## Problema

Cuando el médico llama, la sala debe oír "María López, consultorio número
3.". El Frontend armaba ese texto él mismo con la voz guardada en el
monolito, y el audio lo pedía a `/api/pantallas/voz/*`, que el Backend no
tiene. En Ajustes, el panel de voz estaba apagado (`PANELES_SIN_BACKEND`).

## Contrato (Backend)

Ver la cabecera de `lib/contratos/voz-del-llamado.ts`. En resumen:
`GET|PUT /settings/voice` (con `version`, 409 y 400 con `message`),
`POST /settings/voice/preview` (sin guardar) y `/test` (a todas las
pantallas); `ticket.called.voice` y `voice.test` por el canal; `voiceId` en
cada casilla de la foto.

## Diseño

- **El texto lo arma el servidor.** El Frontend no recalcula nada: dice
  `voice.text` con `rate = speed`, `volume`, una voz `es-*` del género pedido
  (si no, cualquier `es-*`; sin español, solo la campana). Con `bell`, la
  campana antes.
- **No repetir:** los `voice.id` dichos quedan en memoria y en
  `localStorage` (los de `LlamadosAnunciados`, hasta 300 por día). Al cargar
  la foto se dan por dichos los `voiceId` de llamados de más de 20 s: un
  llamado de hace segundos puede tener su evento en camino, y la foto no
  trae el texto para decirlo. "Repetir" trae otro `id` y se dice otra vez.
- **Cola:** uno a la vez, en orden; lo que espera más de 20 s se descarta
  (`caducaEn` en la locución).
- `voice.test` se dice siempre: no se anota ni se filtra.
- Sin `voice` (voz apagada): solo la campana, si `settings.soundEnabled`.
- Habla una sola pantalla por navegador (el portavoz que ya existía,
  `portavoz-del-navegador.ts`). "Activar sonido" ya existía.
- Sin el audio del servidor (llegará con la SPEC-23 del Backend): los
  motores son la app Android (`TurnosTTS`) y `speechSynthesis`; el motor
  `servidor` sale del orden.
- `voice.text` no se guarda ni se escribe en la consola.
- Ajustes → "Voz del llamado": interruptor, piezas ordenables (subir,
  bajar, quitar, "+" con las de `pieceOptions`), nombre corto/completo,
  mujer/hombre, velocidad, volumen, campana, frase general con `{number}`,
  frase por servicio, cómo se dice cada consultorio con su vista previa,
  vista previa del ejemplo y por servicio (`/preview` a los 400 ms de cada
  cambio, ▶ la dice con la voz del navegador), Guardar (409 recarga) y
  "Probar en los TV".

## Tareas

- [x] T-26.1 Contrato, traducción pura y pruebas.
- [x] T-26.2 Ajustes → Voz contra `/settings/voice`.
- [x] T-26.3 `/pantalla` y `/tv` dicen `voice.text` sin repetir.
- [ ] T-26.4 Prueba por el túnel (pasos 1-5 de la guía del Backend).

## Criterios de aceptación

1. Cambiar las piezas a "Turno, Consultorio, Servicio" cambia la vista
   previa sin guardar; guardado, sigue igual al recargar.
2. La frase de Odontología y "sala rosa" en un consultorio sin número se ven
   en la vista previa.
3. "Probar en los TV" suena en el televisor y en la pantalla del personal.
4. Un llamado se dice una vez; recargar el televisor no lo repite;
   "Repetir" lo dice otra vez.
5. Con la voz apagada, solo la campana (si el sonido está encendido).

## Decisiones abiertas

- D-1 La APK (`android-pantalla/`) ya expone `TurnosTTS` y lo usa `/tv`; no
  se tocó. El género pedido llega a la APK como hasta hoy.
