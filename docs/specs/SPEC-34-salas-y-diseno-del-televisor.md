# SPEC-34 — Salas con sus televisores y el diseño de cada pantalla

Estado: en progreso (10-dic-2026). Corresponde a las SPEC-30 y SPEC-31 del
Backend. **Reemplaza a SPEC-25** (grupos de televisores) y a la parte del PIN
general de SPEC-23.

Alcance: `lib/contratos/salas.ts` (nuevo), `lib/pantallas/salas-del-backend.ts`
y `lib/pantallas/diseno-del-televisor.ts` (nuevos, puros),
`app/admin/pantallas/` (pestaña Televisores rehecha), `app/tv/`,
`app/pantalla/` (cuadrícula 12 × 12 solo en `/tv`), `lib/tiempo-real/mensajes.ts`
(`screen.changed`).

## Problema

El Backend ya no tiene grupos de TV ni PIN general (`GET /screens`,
`POST /screens/pin`, `/screen-groups/*`, `PUT /screens/:id/group` dan 404).
Ahora el negocio crea **salas** (con piso opcional), dentro de cada sala sus
**televisores**, y cada televisor tiene su PIN de 3 dígitos, lo que muestra
(todo o una cobertura por servicio), su columna "Servicio", su **diseño**
(Turnos, Video e Imágenes en una cuadrícula de 12 × 12) y su **contenido**
(videos e imágenes de la galería). `DELETE /screens/:id` ahora BORRA el
televisor; para solo desconectar el aparato está `POST /screens/:id/unlink`.

## Contrato (Backend)

Ver la cabecera de `lib/contratos/salas.ts` (no cambiarlo solo aquí).

- `GET /rooms` → `{ rooms }` (salas en orden, con sus televisores en orden).
- Salas: `POST /rooms`, `PATCH /rooms/:id`, `DELETE /rooms/:id`,
  `PUT /rooms/order { roomIds }`, `PUT /rooms/:id/display`.
- Televisores: `POST /rooms/:id/screens` → 201 `{ screen, pin }`,
  `PUT /rooms/:id/screens/order { screenIds }`, `PATCH /screens/:id`
  (`name`, `roomId`, `showAll`, `coverage`, `presentation`),
  `PUT /screens/:id/display { layout?, media? }`, `POST /screens/:id/pin`,
  `POST /screens/:id/unlink`, `DELETE /screens/:id`.
- `GET /screens/uncovered-doctors` → `{ applies, professionals }`.
- `POST /screens/link` → `{ token, screenId, name, roomName, floor }`.
- `GET /screens/board` trae `screen: { id, name, roomName, floor, layout, media }`.
- Canal: `screen.changed { screenIds }` (panel y televisor).

## Diseño

- Traducción pura y validación del diseño con los mismos textos del
  servidor (reglas 1–4), `buscarHueco`, plantillas, `agruparPorPiso`,
  `coberturaEnPalabras`. Pruebas en `tests/salas-del-backend.test.mjs` y
  `tests/diseno-del-televisor.test.mjs`.
- **Sin dependencias nuevas.** El editor del diseño es propio (punteros
  sobre una cuadrícula CSS de 12 × 12, con mover y cambiar tamaño, sin
  montar secciones ni salirse) y arrastrar salas y televisores usa el
  arrastre nativo del navegador. `react-grid-layout` y `@dnd-kit` (que
  sugería el Backend) no hacen falta para tres secciones y unas tarjetas.
- Panel: salas agrupadas por piso (sin encabezados si ninguna tiene piso),
  cada sala una tarjeta con sus televisores dibujados como un TV 16:9 con la
  miniatura del diseño y el nombre encima; estado (En línea / Sin conexión /
  Sin aparato), PIN con ojo y copiar, qué muestra en palabras. Clic → editor
  con pestañas General, Qué muestra, Columna Servicio, Diseño, Contenido,
  PIN y aparato. Crear televisor abre el diálogo del PIN. Relee `GET /rooms`
  cada 30 s con la pestaña a la vista y 500 ms tras `screen.changed`.
- `/tv`: el encabezado igual; debajo, la cuadrícula con las secciones
  visibles. Con el diseño de fábrica (Turnos 8 × 12 y Video 4 × 12) se ve
  como hoy: sin videos, el Video muestra el panel institucional de hoy.
  Video: lista en bucle, sin reiniciar si la lista no cambia, volumen al
  20 % mientras suena un llamado. Imágenes: slide con fundido.
  `/pantalla` (personal) no cambia.
- **Medios completos (T-34.8, corrige §8.3 de `SPEC-30-31-frontend.md` del
  Backend, que pedía `cover`).** Todo video o imagen del televisor se ve
  entero en su sección, sea cual sea su tamaño en la cuadrícula: un solo
  componente, `app/pantalla/MedioCompleto.tsx` (`medio-completo.module.css`),
  con `object-fit: contain` y, detrás, la misma imagen o el poster del video
  ampliado y borroso (sin poster, negro). Lo usan Video, cada imagen del
  slide (el fundido mueve imagen y relleno juntos), el fondo de la cartelera
  de la galería (imagen, video y su primer cuadro; sin el encuadre de antes
  ni el rótulo «Contenido institucional» encima, que tapaba parte) y las
  vistas previas (miniatura del televisor, vista previa del fondo en Ajustes;
  «Ver en pantalla completa» usa la misma cartelera). Cambiar el diseño no
  reinicia nada: solo cambia el CSS. La foto de fábrica del panel sigue
  recortada a propósito (es nuestra y trae su propio rótulo abajo).
  **Cambio del dueño (13-dic-2026, T-34.10):** con `contain` quedaban franjas
  borrosas y no le gustó. Ahora el medio LLENA el 100 % de su sección
  (`object-fit: cover`, centrado): si la forma no coincide se recorta lo
  mínimo y parejo por los bordes. Sin relleno borroso. Mismo componente.

## Tareas

- [x] T-34.1 Contrato, traducción pura y pruebas; borrar grupos y PIN general.
- [x] T-34.2 `/tv`: vínculo nuevo, `screen` en la foto, cuadrícula y `screen.changed`.
- [x] T-34.3 Panel de salas: pisos, tarjetas, crear sala y televisor, PIN.
- [x] T-34.4 Editor del televisor: General, Qué muestra, Columna, PIN y aparato.
- [x] T-34.5 Editor del diseño, selector de contenido y "Aplicar a toda la sala".
- [x] T-34.6 Arrastrar salas y televisores, tiempo real y refresco.
- [ ] T-34.7 Prueba por el túnel (pasos 1-13 de la guía del Backend) con
  `admin.prueba`. **Falta:** la contraseña y poner en `TURNOS_API_URL` el
  túnel de la guía (`9eba-…ngrok-free.app/api`; el `.env` lo cambia el usuario).
- [x] T-34.8 Videos e imágenes completos (`contain` con relleno borroso).
- [x] T-34.10 Los medios llenan su sección (`cover` centrado, sin franjas).
- [ ] T-34.9 Prueba en un TV vinculado por el túnel: Video e Imágenes de
  varios tamaños llenan su sección sin franjas, cambiar el diseño sin
  reiniciar el video, vista previa igual al TV. **Falta:** la contraseña de
  `admin`.

## Decisiones

- D-1: sin `react-grid-layout` ni `@dnd-kit` (ver Diseño). Si el dueño
  quiere arrastrar en el celular o tableta, se revisa.
