# SPEC-22 — La cartelera de la sala contra el Backend

Estado: en progreso (9-dic-2026). Corresponde a la SPEC-19 del Backend.
Alcance: `lib/contratos/cartelera.ts`, `lib/cartelera/backend.ts`,
`lib/tiempo-real/mensajes.ts`, `lib/turnos/columnas-cartelera.ts`
(`textoDeCelda`), `app/admin/turnos/TurnosEnCursoClient.tsx`,
`app/pantalla/PantallaEnVivo.tsx` y `PantallaConSesion.tsx`,
`app/admin/ajustes/` (Columnas, Abreviaturas y Fondo de la cartelera).

## Problema

"Turnos en curso" y la vista de la sala (`/pantalla`, "Abrir pantalla")
pedían la foto a `/api/turnos/pantalla` del monolito, que el Backend no
tiene. En Ajustes, columnas, abreviaturas y fondo estaban apagados ("aún no
se guarda en el servidor").

## Contrato (Backend)

`GET /api/tickets/board` (secciones `tickets`, `display`, `open-screen` o
`arrivals`; 403 sin ellas, 401 sin token):

- `slots[]`: una casilla por puesto (`seat`), en orden. `code: null` =
  consultorio libre. `nextCode` es una previsión ("Sigue: C-007").
  `serviceName` ya viene abreviado (y cambiado por programa o especialidad si
  la columna lo pide): no se recalcula. `patientName`, `documentLast4`,
  `program`, `specialty` solo vienen si una columna activa los pide.
- `settings`: `columns` (solo activas, en orden), `background` (`''` de
  fábrica, `'none'` liso, o URL https), `soundEnabled`, `volume`,
  `footerMessage`.
- `now`: hora del servidor; "reciente" se mide contra ella.

Cuándo pedirla (canal de SPEC-21): `channel.ready { upToDate: false }`,
`office.freed`, `queue.changed`, `board.changed`, `day.changed`,
`settings.changed`. `ticket.called` trae la casilla: se pinta reemplazando la
del mismo `seat`; si el `seat` no estaba, se pide la foto. Ahora puede traer
`patientName`, `documentLast4`, `program`, `specialty` (misma regla).

`GET/PUT /api/settings/board` (sección `settings`): `columns` (todas, en
orden, con `show`/`showByOffice` en `service` y `serviceIcon` en `office`),
`abbreviations` (`{ name, short }`), `background`, `version`, `fields`. El
PUT manda todo junto con la `version`; 400 con mensaje en español; 409 si
otro guardó antes.

## Diseño

- Traducción pura en `lib/cartelera/backend.ts` (campos del Backend ↔ campos
  internos de `columnas-cartelera.ts`):
  `patient→paciente`, `document→documento`, `service→especialidad`,
  `office→consultorio`, `professional→medico`, `code→turno`,
  `calledAt→horaLlamado`, `program→programa`, `specialty→especialidadMedico`;
  `show`: `program→programa`, `specialty→especialidad`,
  `programOrSpecialty→programaOEspecialidad`, `service→servicio`;
  fondo: `''→''`, `'none'→'ninguno'`, URL → URL.
- La casilla del Backend lleva `servicioEnLaSala` (el `serviceName` tal cual)
  y `consultorioEnLaSala` (`officeNumber`, o `officeName` si es `null`):
  `textoDeCelda` los usa en vez de recalcular. Por eso la foto del Backend
  llega con `abreviaturas: []` (ya vienen aplicadas).
- `/pantalla` (`PantallaConSesion`) pide `/api/tickets/board` y escucha
  `/api/realtime/stream` (`crearCanalDelBackend`). `PantallaEnVivo` recibe
  `leerFoto` (traduce la respuesta) y `canalDelBackend`. El cierre normal del
  canal (4–6 min) no muestra "sin conexión": hay 4 s de gracia. `/tv` sigue
  con su canal propio (SPEC-20 del Backend).
- "Turnos en curso" pide `/api/tickets/board` con cada aviso (el servidor la
  guarda 1,5 s).
- Ajustes: `useCarteleraDelNegocio` (GET/PUT `/api/settings/board`). Columnas,
  Abreviaturas y "Fondo de la cartelera" se editan cada uno en su ventana y
  guardan todo junto con la `version`. 400 → el mensaje tal cual; 409 → aviso,
  recarga y se vuelve a abrir.

## Tareas

- [x] T-22.1 Contrato y traducción pura (foto, casilla del canal, ajustes),
  con pruebas.
- [x] T-22.2 `textoDeCelda` con lo que ya resolvió el Backend.
- [x] T-22.3 Turnos en curso y `/pantalla` contra `/api/tickets/board` y el
  canal del Backend.
- [x] T-22.4 Ajustes > Columnas, Abreviaturas y Fondo contra
  `/api/settings/board`.
- [ ] T-22.5 Prueba por el túnel (pasos 1-5 de la guía del Backend).

## Criterios de aceptación

1. "Turnos en curso" muestra los consultorios de hoy (con citas o con médico).
2. Un llamado aparece solo en `/pantalla` con código, médico, paciente y
   "Sigue".
3. Quitar Paciente y poner Documento: la cartelera cambia sola; el siguiente
   llamado muestra `•••4321` y `patientName` no viaja.
4. 6 columnas activas → mensaje del Backend; dos pestañas guardando → la
   segunda ve el aviso de 409.
5. Una abreviatura nueva se ve en la columna Servicio.

## Decisiones abiertas

- D-1 Fondo por URL: el Backend acepta cualquier URL `https`, pero la
  política de contenido del Frontend (`img-src` en `next.config.js`) solo deja
  cargar imágenes de `res.cloudinary.com`. Por ahora la ventana solo acepta
  fotos de Cloudinary. ¿Se abre `img-src` a cualquier `https:`?

## Fuera de alcance

Televisores con PIN (`/tv`, SPEC-20 del Backend). La subida de fotos de fondo
(`/api/fondos`, del monolito). Las sugerencias de nombres del editor de
abreviaturas siguen leyendo rutas del monolito (si fallan, el editor sirve
igual).
