# SPEC-66 — Soporte técnico con tickets

- **Estado:** hecha y probada en local; falta el aviso en un celular real (necesita HTTPS)
- **Pedido del dueño:** 24-dic-2026
- **Backend:** SPEC-55 (hecha y probada en local; en GitHub)

## Problema

Quien usa Turnetix no tiene desde dónde reportar una falla, y Turnetix no se entera de
quién la tiene, en qué institución ni en qué municipio.

## Qué se hace

1. **«Soporte técnico» para todos los roles** (administrador, admisionista, portero y médico).
   No es un permiso: siempre está. Abrir un ticket (tema, texto y archivos), ver los suyos y
   conversar. El administrador también lee los de toda su institución, sin escribir en ellos.
2. **Bandeja del super administrador** (`/plataforma/soporte`): abiertos y cerrados, buscador,
   prioridad primero; institución, municipio, persona, rol y tema a la vista; prioridad y cerrar.
3. **Avisos** al abrirse un ticket: en la página (aviso, campana y cuenta en el menú) y en el
   celular con Web Push, que no consulta al servidor.
4. **Municipio y departamento** en cada sede (la ficha del cliente, SPEC-67).

## Decisiones

- Horario: lo fija el dueño en su panel (SPEC-70). De partida, lunes a viernes, 8:00 a 12:00 y
  14:00 a 18:00, cerrado en festivos de Colombia. Fuera de horario el ticket queda en pausa
  y el mensaje se guarda; con prioridad se sigue atendiendo.
- Solo el super administrador cierra. Al cerrar se borran fotos, videos y archivos; el texto queda.
- Los archivos van al servidor del Backend, nunca a Cloudinary.
- La interfaz es propia: no se copia la de Salud Plus.
- Se avisa que no se envíen datos de pacientes.
- Tiempo real: `support.changed` llega por el canal ya abierto y se reparte con un aviso dentro
  del navegador, como `lib/marca/aviso-logo.ts`. `/soporte` abre el del personal: ahí se espera
  una respuesta y debe llegar al instante. En las demás, la cuenta se pregunta cada minuto y solo
  si hay un ticket abierto.
- El primer archivo va al crear el ticket; los demás, como mensajes siguientes, con avance.
- El aviso al celular necesita HTTPS (salvo `localhost`). En iPhone, además, «Agregar a pantalla
  de inicio» (iOS 16.4 o posterior).

## Contrato

- Personal `/api/support/…` y médico `/api/doctor/support/…`: `GET summary`,
  `GET tickets?scope=mine|all&limit&offset`, `POST tickets` (`topic`, `text`, `file?`),
  `GET tickets/:id`, `POST tickets/:id/messages` (`text?`, `file?`), `POST tickets/:id/read`,
  `GET files/:messageId`.
- Super administrador `/api/platform/support/…`: `GET summary`,
  `GET tickets?status=OPEN|CLOSED&q=&limit&offset`, `GET tickets/:id`,
  `POST tickets/:id/messages` (409 `support_paused`), `POST tickets/:id/read`,
  `PATCH tickets/:id { isPriority }`, `POST tickets/:id/close`, `GET files/:messageId`, SSE `stream`.
- Avisos `/api/platform/push`: `GET`, `POST devices`, `DELETE devices/:id`, `POST test`.
- Límites: 50 MB por archivo, 30 archivos por ticket, 5 tickets abiertos por persona, 2000 letras.

## Tareas

- [x] T-66.1 Contrato `lib/contratos/soporte.ts`, lógica pura `lib/soporte/` y pruebas; rutas nuevas
      en `tests/datos/rutas-del-backend.json`.
- [x] T-66.2 `support.changed` en `lib/tiempo-real/mensajes.ts` y su reparto en `canal-en-vivo.ts`.
- [x] T-66.3 Pantalla de los usuarios y botón «Soporte» en `BarraSuperior` y `AppShell`.
- [x] T-66.4 Bandeja `/plataforma/soporte` (actualiza `tests/sincronia-con-el-backend.test.mjs`).
- [x] T-66.5 `push` y `notificationclick` en `public/sw.js`, y «Avisos en este equipo».
- [x] T-66.6 Municipio y departamento en la sede.
- [x] T-66.7 `npm run verify` y revisión en el navegador con los cinco roles, en PC y celular.
- [x] T-66.8 `AGENTS.md` de los dos repositorios, spec del Backend y subida a `main`.
- [ ] T-66.9 Un aviso real en el celular del dueño, con el dominio definitivo.

## Lo que corrigió la prueba de usabilidad

- La respuesta tardaba hasta un minuto en verse en `/soporte`: la página no abría el canal.
- En la lista, la última foto tapaba lo que la persona pidió («Archivo»): se sigue leyendo el texto.
