# SPEC-45 — Vista del médico (consultorio rediseñado)

Estado: en progreso · 13-dic-2026 · Solo Frontend (el Backend no cambia).

## Problema

El dueño mandó la imagen de cómo quiere ver `/consultorio`: cabecera con la
marca, el hospital, «En vivo», el consultorio y el médico; arriba el
«Paciente en atención» con sus datos en una franja; abajo «Pacientes de hoy»
en una tabla con pestañas «En espera (N)» / «Atendidos (N)» y un buscador.
Pide además que llamar, marcar como atendido y repetir el llamado sean
fáciles, con palabras que el médico entienda.

Hoy la pantalla tiene el paciente con un código grande, la fila aparte a la
derecha y la agenda en grupos plegables: tres sitios para lo mismo, y para
actuar sobre una cita hay que abrir su fila.

## Lo que se ve (igual a la imagen)

- **Cabecera blanca:** marca Turnetix | logo del negocio, «Mi consultorio»
  y el nombre del negocio (de `GET /doctor/session` → `business`; si no
  viene, solo «Mi consultorio») | pastilla «En vivo» (verde) o
  «Reconectando…» (ámbar) según el canal | pastilla con el consultorio |
  iniciales, nombre del médico y servicio | «Salir».
- **Paciente en atención:** ícono, título y «Información del paciente y
  detalle de su atención actual.». Tarjeta con nombre, «Documento: …»,
  pastilla «En consulta». Franja con: Hora de la cita, Hora de llegada,
  Consulta (el servicio), Turno (el código que sale en el televisor y las
  veces que se llamó). La edad y la observación de la imagen **no las da el
  Backend**: no se inventan; si algún día llegan, se agregan a la franja.
- **Pacientes de hoy:** ícono, título, «Listado de pacientes programados
  para el día.», buscador «Buscar paciente…» (nombre, documento o turno,
  sin tildes ni mayúsculas). Pestañas «En espera (N)», «Atendidos (N)» y
  «Aún no llegan (N)». Tabla: #, Paciente (nombre y documento), Hora de la
  cita, Hora de llegada, Turno, Estado.

## Mejoras de uso

1. **Un botón grande para lo que más se hace.** Con alguien en consulta, la
   tarjeta lleva tres botones: «Repetir llamado» (R), «No se presentó» (N)
   y «Terminar consulta» (A, verde). Sin nadie en consulta, la tarjeta dice
   «No tienes a nadie en consulta» y el botón grande «Llamar a {nombre}»
   (S) con su hora de cita y su llegada.
2. **El siguiente siempre a la vista.** Con alguien en consulta y gente
   esperando, debajo de los botones: «Sigue: {nombre} · llegó a las …» con
   «Terminar y llamar al siguiente» (S): primero manda `attended` del que
   está en consulta y, si salió bien, `next` con `openTicketId: null`. Así
   no queda «Por confirmar» (el Backend lo dejaría así si solo se llamara
   al siguiente).
3. **Llamar a uno en particular** desde su fila («Llamar», visible al pasar
   el mouse o con foco, y siempre en pantallas táctiles). Si el Backend
   pregunta (`confirm_call`), sale la ventana de siempre.
4. **Lo que falta confirmar no se pierde.** En «Atendidos», las citas
   «Por confirmar» (cerradas al llamar a otro) muestran «Sí entró» / «No
   vino» en la misma fila (la pregunta va en la ayuda del botón); la pestaña
   lleva un punto ámbar con cuántas faltan. «Volver a llamar» cuando el
   Backend lo permite (`recoverable`).
5. **Atajos de teclado** S, R, A, N con su letra en el botón; no actúan en
   campos ni con ventanas abiertas. Todo se apaga mientras una acción está
   en curso (una sola vez).
6. **Palabras:** «Terminar consulta» en vez de «Atendido», «Repetir
   llamado», «No se presentó», «En espera», «Llegó tarde», «Por confirmar»,
   «Esperando hace 12 min». Nombres en MAYÚSCULAS se muestran con
   mayúscula inicial; el documento con puntos de mil.

Lo demás de SPEC-19/20/21 no cambia: `openTicketId`, `stale_screen`,
`confirm_call`, cola sin red, canal en vivo, agenda de otro día (selector
de fecha junto a las pestañas, sin acciones).

## Diseño técnico

- Lógica pura nueva `lib/consultorio/vista-del-medico.ts` (hora legible,
  nombre y documento legibles, iniciales, pestañas y conteos, búsqueda,
  siguiente, datos del paciente en consulta, minutos de espera) con
  pruebas en `tests/vista-del-medico.test.mjs`.
- `useEscritorio` devuelve también el estado del canal (`useRecargaEnVivo`)
  y `enviar` dice si salió bien (para encadenar).
- Piezas sin red: `VistaDelMedico` (atajos), `CabeceraDelMedico`,
  `PacienteEnConsulta`, `PacientesDeHoy` (columnas en
  `pacientes-de-hoy.module.css`, ancho fijo de acciones para alinear).
  `ConsultorioClient` solo traduce botones a peticiones. Se borró
  `AgendaDelMedico.tsx` y las piezas viejas de `PiezasDelConsultorio`.
- Muestra sin Backend en `/muestra-consultorio` (solo desarrollo).

## Tareas

- [x] T-45.1 Lógica pura y pruebas (8).
- [x] T-45.2 Cabecera, paciente en atención y botones con atajos.
- [x] T-45.3 Pacientes de hoy: pestañas, buscador, tabla y acciones por fila.
- [x] T-45.4 Muestra sin Backend y revisión a la vista (1366 × 900 y 375).
- [ ] T-45.5 Que el dueño la revise y prueba con un PIN de médico por el
  túnel (llamar, repetir, terminar, terminar y llamar, no se presentó,
  «Por confirmar», `confirm_call`). **Falta:** el PIN de un médico.

## Segunda vuelta (13-dic-2026, imagen del dueño)

- [x] T-45.6 «Paciente en atención» como la imagen: tarjeta blanca grande con
  la pastilla «Consultorio libre» / «En consulta», al centro el paciente (o
  «Sin paciente en atención» con quién espera) y debajo cuatro botones
  grandes siempre en el mismo sitio: «Llamar siguiente paciente» (azul, S),
  «Atendido» (verde, A), «Repetir llamado» (gris, R) y «No se presentó»
  (rojo, N). Cada uno dice en una línea qué hace; apagados se ven tenues.
  Fondo de la página gris claro. Vista en `next start` (build temporal).

- [x] T-45.7 Sin selector de fecha (pedido del dueño): el médico solo ve y llama a los pacientes de hoy; `GET /doctor/desk` sin `?date=`.


## Tercera vuelta (18-dic-2026, imagen del dueño)

- [x] T-45.8 Como la segunda imagen: «Paciente en atención» con título y
  franja azul clara (persona, nombre, «Documento:», «Turno:», «Consulta:»,
  pastilla «En consulta» y las cajitas «Hora de la cita» / «Hora de
  llegada»); sin nadie, la misma franja con «Sin paciente en atención» y
  «Consultorio libre». Cuatro botones de una línea en fila: «Llamar
  siguiente paciente» (azul), «Marcar como atendido» (verde claro),
  «Repetir llamado» (blanco) y «No se presentó» (rojo claro). Tabla de
  «Pacientes de hoy» con filas separadas por una línea (sin tarjetas) e
  ícono de persona. Edad y observación siguen sin mostrarse (el Backend no
  las da); la columna «Consulta / Programa» tampoco (la cita no trae
  programa): queda «Turno».
- [x] T-45.9 Tras «No se presentó» o «Atendido» ya no hay «Volver a llamar»
  ni el texto del plazo, aunque el Backend diga `recoverable`. Solo queda en
  «Por confirmar» (cerrada sola al llamar a otro).

## Cuarta vuelta (19-dic-2026)

- [x] T-45.10 Vuelve «Volver a llamar» tras «No se presentó» (y tras
  «Atendido»), como en SPEC-19: lo decide el Backend con `recoverable` en
  cada fila de `GET /doctor/desk` y se hace con
  `POST /doctor/tickets/:id/recall { openTicketId }`. Vencido el plazo, la
  fila dice hasta qué hora se podía (`recallEndedAt`). Se deshace el corte de
  T-45.9, que lo quitaba aunque el Backend lo permitiera. Visto en
  `/muestra-consultorio` (No se presentó → pestaña Atendidos con el botón).
