<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md — Sistema de Turnos (Frontend)

Punto de entrada y **memoria persistente** del proyecto. Las conversaciones se
reinician: no dependas del historial, depende de este archivo.

## Protocolo de cada sesión

1. **Al empezar:** lee este archivo completo, luego la spec activa que toque
   (`docs/specs/`). No empieces a escribir código sin saber en qué spec cae.
2. **Durante:** trabaja una tarea `T-NN.x` a la vez. Sin spec, no hay
   implementación (ver `docs/specs/README.md`).
3. **Al terminar cada tarea:** `npm run verify` en verde; actualiza aquí el
   tablero, el estado y el registro; actualiza la spec.

## Qué es

Frontend del sistema de turnos de la **ESE Hospital San Rafael de Chinú**:
admisiones, ventanilla, consultorio (médico con PIN), panel de administración y
pantalla de sala de espera (televisor). Producto: `PRODUCT.md`.

Next.js 16 (App Router) · React 19 · TypeScript estricto · Tailwind 3 ·
Auth.js v5 · Node ≥ 24. **Solo Frontend:** sin base de datos ni lógica de
negocio de servidor (ADR-0001).

## Referencias (solo lectura, nunca se modifican)

| Para | Proyecto | Qué se toma |
| --- | --- | --- |
| Metodología SDD | `C:\Users\Jesus\Music\CliqCut\cliqCut-Web` | `AGENTS.md` + `PRODUCT.md` + `docs/specs/SPEC-NN-*.md` |
| Arquitectura | `C:\Users\Jesus\Music\DIGITURNOS\VibetelFrontEnd-main` | Auth.js Credentials contra API externa, token Bearer, sockets con reconexión y guard |
| Diseño visual | `C:\Users\Jesus\Music\Terram-main` | Tokens, `globals.css`, modales, sidebar, íconos, movimiento |

## Reglas y decisiones de arquitectura

1. **Solo Frontend.** Nada de Prisma, PostgreSQL, ORM, migraciones ni route
   handlers de negocio. Único route handler: `app/api/auth/[...nextauth]`.
   (ADR-0001)
2. **Un solo contrato con el Backend:** `docs/specs/SPEC-03-contrato-backend.md`
   y los tipos de `lib/contratos/`. No cambiar el contrato solo aquí.
3. **Cambiar de Backend = cambiar `TURNOS_API_URL`.** Nada más.
4. **El navegador llama a `/api/*` del mismo origen; `proxy.ts` reenvía al
   Backend con el Bearer de la sesión.** El token del Backend nunca llega al
   JavaScript de la página. (ADR-0002)
5. Servidor del Frontend → `pedirAlBackend` (`lib/backend/servidor.ts`,
   `server-only`). Cliente → `pedir` (`lib/api/cliente.ts`) o hooks de
   `lib/hooks.ts`. Nunca `fetch` suelto en un componente.
6. `lib/<dominio>/` es TypeScript puro (sin red, sin `node:*`, sin React).
   Ningún archivo de cliente importa tipos de un módulo con lógica de servidor.
7. Sesión: Auth.js Credentials → `POST /api/auth/login` del Backend. Inactividad
   por rol y tope de 12 h en el Frontend (`lib/seguridad/sesion-personal.ts`).
8. Diseño: `docs/diseno/sistema-de-diseno.md`. Pantallas nuevas solo con tokens
   (`bg-canvas`, `bg-superficie`, `text-tinta`, `border-borde`, `bg-primario`).
   `/pantalla` y `/tv` tienen su propio estilo y no se migran.
9. Textos en español. Errores que digan la verdad y qué hacer.
10. No se tocan: bases de datos externas, `.env` del usuario, proyectos de
    referencia, `android-pantalla/` (salvo spec propia).

## Dónde está cada cosa

```
app/                  páginas (page.tsx delgado + *Client.tsx)
app/api/auth/         Auth.js (único route handler)
app/actions/auth.ts   Server Actions de sesión
components/ui/        componentes reutilizables
components/layout/    AppShell, RoleShell, navegación, vigía de inactividad
lib/backend/          cliente REST del Backend (servidor)
lib/api/              cliente REST del navegador, errores, reintentos
lib/contratos/        tipos del contrato (eventos en vivo, auth, seguridad...)
lib/turnos/types.ts   DTO principales del dominio
proxy.ts              puerta hacia el Backend
docs/specs/           specs (SDD)        docs/adr/   decisiones
docs/arquitectura/    estándar técnico   docs/diseno/ sistema de diseño
docs/backend/         referencia heredada del monolito (infra del Backend)
tests/                node --test (presentación, cliente, sesión, proxy)
android-pantalla/     app Android del televisor
```

## Comandos

| Tarea | Comando |
| --- | --- |
| Desarrollo | `npm run dev` (necesita el Backend en `TURNOS_API_URL`) |
| Calidad completa | `npm run verify` (lint + typecheck + test + build) |
| Solo pruebas | `npm test` |

Variables: `.env.example`. Obligatorias: `TURNOS_API_URL`, `NEXTAUTH_SECRET`.

## Estado actual (5-dic-2026)

- Backend local eliminado; el Frontend compila y pasa `verify`
  (lint 0 avisos, typecheck, 1141 pruebas, build).
- Sin Backend real conectado: las pantallas con datos fallan con "Sin conexión
  con el servidor" hasta resolver SPEC-03.
- Tokens base del sistema de diseño aplicados, pantallas sin migrar.

### Specs

| Spec | Estado |
| --- | --- |
| SPEC-01 Frontend solo | hecha |
| SPEC-02 Sesión contra el Backend | hecha, sin verificar con Backend real |
| SPEC-03 Contrato con el Backend | en progreso: login adaptado al Backend real (DigiTurno API) |
| SPEC-04 Sistema de diseño | propuesta: decisiones D-1, D-2, D-3 |
| SPEC-05 Tiempo real | reemplazada por SPEC-21 (D-1: el Backend usa SSE) |
| SPEC-07 Programas y especialidades | en progreso: conectado; falta probar por el túnel con `admin` |
| SPEC-06 Página de inicio pública | en progreso: hecha la página; falta D-2 (indexar) |
| SPEC-09 Planes | hecha; D-1: pantalla en TV propio; D-2: foto del portátil con módulos reales |
| SPEC-08 Demo interactiva del digiturno | en progreso: hecha; falta que el dueño la pruebe con sonido |
| SPEC-13 Módulos a la medida | en progreso: hecha; falta que el dueño la revise |
| SPEC-12 Mejora de la demo | en progreso: hecha; falta que el dueño la pruebe con sonido |
| SPEC-11 Mejora de la portada | en progreso: hecha; falta que el dueño la revise |
| SPEC-10 Sobre nosotros profesional | en progreso: hecha con logos; faltan D-1/D-2 |
| SPEC-14 Parrilla de citas y consultorios | en progreso: conectada; falta la prueba por el túnel con `admin` |
| SPEC-15 Carga de agenda, jornadas y purga | en progreso: conectada; falta la prueba por el túnel con `admin` |
| SPEC-16 Citas por tarjetas | en progreso: conectada; falta la prueba por el túnel con `admin` |
| SPEC-17 Filtros en una fila, tarjeta de paciente y X propia | en progreso: hecha; falta la prueba por el túnel con `admin` |
| SPEC-18 Registro de llegada | en progreso: conectada; falta la prueba por el túnel con `admin` |
| SPEC-19 Consultorio del médico | en progreso: conectada; falta la prueba con un PIN de médico |
| SPEC-20 Equipos bloqueados y cierres que no llegaron | en progreso: conectada; falta la prueba por el túnel con `admin` y un PIN |
| SPEC-21 Tiempo real contra el Backend | en progreso: conectada; falta la prueba por el túnel con `admin` y un PIN |
| SPEC-22 Cartelera de la sala | en progreso: conectada; falta la prueba por el túnel con `admin` y un PIN; D-1 (fondo por URL) |
| SPEC-23 Televisores | en progreso: conectada; falta la prueba por el túnel con `admin`; D-1 (APK) |
| SPEC-24 Diseño de la cartelera | en progreso: hecho; falta que el dueño lo revise en el televisor; D-1, D-2 |
| SPEC-25 Grupos de televisores | en progreso: conectada; falta la prueba por el túnel con `admin` |
| SPEC-26 Voz del llamado | en progreso: conectada; falta la prueba por el túnel con `admin` y un PIN |
| SPEC-27 Ajustes en páginas | en progreso: hecha; falta que el dueño la revise (sin verla a la vista: pide `admin`) |
| SPEC-28 Audio de la voz desde el servidor | en progreso: conectada; falta la prueba por el túnel con `admin` y un PIN |
| SPEC-29 Logo del negocio | en progreso: conectada; falta la prueba por el túnel con `admin` |
| SPEC-30 Galería del negocio (fondo con imagen o video) | en progreso: conectada; falta la prueba por el túnel con `admin` |
| SPEC-31 Historial y Reportes | en progreso: conectada; falta la prueba por el túnel con `admin` |

## Tablero de tareas

### Bloqueadas
- T-31.4 Prueba de SPEC-31 por el túnel (Historial de ayer y por estado,
  Reportes de hoy con código, PDF con logo, periodo > 92 días).
  **Falta:** la contraseña de `admin`.
- T-30.4 Prueba de SPEC-30 por el túnel (pasos 1-5 de la guía del Backend:
  subir imagen y video, video de fondo en el TV sin recargar, imagen → Liso
  → Fábrica, borrar el video en uso, GIF / video > 3 min / > 50 MB).
  **Falta:** la contraseña de `admin`.
- T-29.5 Prueba de SPEC-29 por el túnel (pasos 1-5 de la guía del Backend:
  PNG grande en la barra lateral, la cartelera y el televisor sin recargar,
  aviso de baja resolución, GIF o > 5 MB rechazado, "Volver al logo
  original", vincular TV con el código del negocio y con uno inventado).
  **Falta:** la contraseña de `admin`.
- T-28.3 Prueba de SPEC-28 por el túnel (pasos 1-4 de la guía del Backend:
  "Escuchar" y "Escuchar" por consultorio suenan en el navegador, "Probar
  en los TV" con el audio del servidor, un llamado real en `/tv` y
  `/pantalla` y "Repetir", respaldo con un id inventado o sin red para el
  audio). **Falta:** la contraseña de `admin` y el PIN de un médico.
- T-26.4 Prueba de SPEC-26 por el túnel (pasos 1-5 de la guía del Backend:
  piezas "Turno, Consultorio, Servicio" en la vista previa y guardadas,
  frase de Odontología y "sala rosa", "Probar en los TV" en el televisor y
  en `/pantalla`, un llamado dicho una vez y no al recargar, "Repetir" lo
  dice otra vez, voz apagada = solo campana). **Falta:** la contraseña de
  `admin`, el PIN de un médico y poner en `TURNOS_API_URL` el túnel nuevo
  de la guía (`fc79-…ngrok-free.app/api`; el `.env` lo cambia el usuario).
- T-25.4 Prueba de SPEC-25 por el túnel: crear un grupo con un servicio,
  vincular `/tv` con su PIN y ver solo ese servicio, mover un televisor de
  grupo, "Usar el PIN general", columna Servicio por grupo y aviso de
  médicos sin televisor. **Falta:** la contraseña de `admin` (y el túnel
  arriba: el 9-dic respondía la página de error de ngrok).
- T-23.5 Prueba de SPEC-23 por el túnel (pasos 1-5 de la guía del Backend:
  Crear PIN, vincular `/tv` con `hospital-chinu`, llamado en el televisor,
  4 PIN malos y desbloqueo como Televisor, renombrar y desvincular).
  **Falta:** la contraseña de `admin`.
- T-22.5 Prueba de SPEC-22 por el túnel (pasos 1-5 de la guía del Backend:
  Turnos en curso con los consultorios de hoy, llamado que aparece solo en
  `/pantalla`, Documento en vez de Paciente sin `patientName` en la pestaña
  Red, 6 columnas y 409 desde dos pestañas, abreviatura en Servicio).
  **Falta:** la contraseña de `admin` y el PIN de un médico.
- T-21.5 Prueba de SPEC-21 por el túnel (pasos 1-8 de la guía del Backend:
  canales `200 text/event-stream` con `channel.ready`, "Siguiente" actualiza
  Turnos en curso, llegada actualiza la fila del médico, editar un servicio,
  red cortada 20 s, cierre a los 6 min sin aviso, otro ingreso del médico
  vuelve al PIN, sin token en las URL). **Falta:** la contraseña de `admin`
  y el PIN de un médico.
- T-20.5 Prueba de SPEC-20 por el túnel (pasos 1-5 de la guía del Backend:
  PIN mal 4 veces, tarjeta y desbloqueo, historial con "Lo desbloqueó" y
  "Después entró", operador con 403, cola con `queuedAt` de hace 11 min y
  el aviso en Turnos en curso). **Falta:** la contraseña de `admin` y el
  PIN de un médico.
- T-19.5 Prueba de SPEC-19 por el túnel (pasos 1-7 de la guía del Backend:
  fila en orden, llamar y repetir, "Sin confirmar" y "No vino", volver a
  llamar, `confirm_call`, dos pestañas con `stale_screen`, Atendido).
  **Falta:** el PIN de un médico con citas de hoy y llegadas registradas.
- T-18.5 Prueba de SPEC-18 por el túnel: llegada de una cita de hoy (X-001),
  repetirla (mismo código, "Ya tenía su llegada registrada"), cita con la
  hora pasada ("Llegó tarde"), y en Citas la cita con su código y "En
  espera". **Falta:** la contraseña de `admin`.
- T-17.6 Prueba de SPEC-17 por el túnel: buscar un paciente de la tarde con
  la mañana abierta (salta sola) y confirmar su llegada desde su tarjeta.
  **Falta:** la contraseña de `admin`.
- T-16.5 Prueba de SPEC-16 por el túnel: scroll de un médico con más de 10
  citas sin repetir, "cons 3", 4 dígitos de una cédula, médico sin citas.
  **Falta:** la contraseña de `admin`.
- T-15.6 Prueba de SPEC-15 por el túnel: XML de mañana en la parrilla,
  subirlo otra vez sin citas nuevas, XML de un día pasado con confirmación.
  **Falta:** la contraseña de `admin`.
- T-14.6 Prueba de SPEC-14 por el túnel (parrilla de mañana, 409,
  Intercambiar, marca temporal, cancelar desde la tarjeta) y D-1 (forma de
  la cita). **Falta:** la contraseña de `admin`.
- T-07.7 Probar Ajustes por el túnel (pasos 1-6 de la guía, SPEC-07):
  version, 409, tope de cierre, `offices: "Salas"`. **Falta:** la
  contraseña de `admin`.
- T-07.4 Probar programas y especialidades por el túnel (pasos de
  SPEC-07). **Falta:** la contraseña de `admin` de `hospital-chinu`.
- T-07.5 Prueba con un operador de solo `professionals`: espera el mapeo de
  claves de `sections` (`services`…) a rutas del menú (T-03.1).
- T-02.3 Probar login con `admin`, salida, inactividad y 401 contra el
  Backend real. **Falta:** que el usuario entre con la contraseña de `admin`
  (no la tiene el agente); el log `[auth] login 200 ...` lo confirma.

### Pendientes
- SPEC-27 T-27.4: que el dueño revise Ajustes por secciones (índice →
  Sala de espera con Cartelera / Sonido y voz / Televisores, Agenda, Sistema).
- SPEC-24 T-24.4: que el dueño revise el diseño nuevo en el televisor. D-1
  ("Módulos personalizables" en la sala) y D-2 (vista previa del fondo en
  Ajustes, aún a pantalla completa).
- SPEC-23 D-1: `TurnosTV/<versión>` en el `User-Agent` y el aviso de
  `/screens/app-version` son de la APK (`android-pantalla/`, sin spec).
- SPEC-22 D-1: ¿abrir `img-src` a cualquier `https:` para el fondo por URL?
  Hoy solo se aceptan fotos de Cloudinary.
- SPEC-10: resolver D-1 (¿Salud Plus ya en operación?) y D-2 (permiso de
  marca del hospital y de Salud Plus).
- T-08.3 Probar la demo (`/demo`) con sonido en un equipo con voz en
  español (Chrome trae "Google español").
- T-06.3 Resolver D-2 de SPEC-06 (`noindex`).
- T-04.0 Resolver D-1 (paleta), D-2 (íconos), D-3 (Tailwind 4) de SPEC-04.
- T-04.1 … T-04.6 Migración visual por fases (SPEC-04).
- T-02.4 Refresh token, si el Backend lo ofrece.
- Despliegue solo-Frontend: revisar `deploy/` (nginx, systemd, APK) y escribir
  su guía. La guía anterior está en `docs/backend/`.

### En progreso
- T-03.2 Quitar las rutas del monolito en español (`/api/turnos/*`,
  `/api/profesionales/*`, `/api/usuarios`, `/api/pantallas/*`,
  `/api/seguridad/*`): el Backend solo tiene rutas en inglés por recurso
  (Swagger en `<TURNOS_API_URL>/docs-json`). Hecho: PIN de médicos y
  Consultorios. Con equivalente directo: Usuarios (`/users`), Abreviaturas,
  Turnos en curso, Operador y `lib/hooks.ts` (`/services`, `/programs`,
  `/specialties`, `/offices`, `/professionals`), Nueva cita y cancelar
  (`/appointments`, `/appointments/:id/cancel`), Cambiar profesional
  (`/appointments/target-professionals`, `/:id/change-professional`),
  `diseno-sala.ts` (`/settings/board`), `backend/configuracion.ts`
  (`/settings`), voz de la pantalla (`/screens/voice/:id`), logo (`/brand`,
  SPEC-29), catálogos (`lib/api/catalogos-del-backend.ts`). Lista al día:
  `docs/arquitectura/rutas-del-monolito.md`. Sin equivalente: red del hospital, estadísticas, historial, histórico,
  simulación, ocupación/unificar/actividad de consultorios, pantallas de
  demostración y la ventanilla del operador (pendientes, llamar, repetir).
- T-03.1 Contrato contra el Backend real (Swagger en `<TURNOS_API_URL>/api/docs`).
  Hecho: login `{ username, password }`, roles ADMIN/OPERATOR, renovación con
  `check-status`, cabecera `ngrok-skip-browser-warning`, respaldo de
  `/api/version` (`lib/backend/rutas-pendientes.ts`).
  Pendiente: `/api/auth/check-status|sections|password` chocan con Auth.js
  en el navegador; claves de `sections` contra el menú; resto de rutas del
  monolito (aún no existen en el Backend).

### Completadas
- 9-dic-2026 · SPEC-31 T-31.1…T-31.3 Historial (`/history`) y Reportes (`/reports/tickets`) contra el Backend.
- 9-dic-2026 · SPEC-30 T-30.1…T-30.3 Galería del negocio y video de fondo en la cartelera.
- 9-dic-2026 · SPEC-29 T-29.1…T-29.4 Logo del negocio contra `/api/brand` y sin `/api/marca`.
- 9-dic-2026 · SPEC-28 T-28.1/T-28.2 Audio de la voz del servidor en `/tv` y `/pantalla`, y "Escuchar" en Ajustes.
- 9-dic-2026 · SPEC-27 T-27.1…T-27.3 Ajustes en páginas: índice y una sección por dirección, sin ventanas.
- 9-dic-2026 · SPEC-26 T-26.1…T-26.3 Voz del llamado: Ajustes contra `/settings/voice` y `/pantalla` y `/tv` dicen `voice.text`.
- 9-dic-2026 · SPEC-25 T-25.1…T-25.3 Grupos de televisores contra `/api/screen-groups` en el panel de Televisores.
- 9-dic-2026 · SPEC-24 T-24.1…T-24.3 Diseño nuevo de la cartelera (imagen del dueño).
- 9-dic-2026 · SPEC-23 T-23.1…T-23.4 Televisores: panel contra `/api/screens` y `/tv` con código, PIN, cartelera y canal del Backend.
- 9-dic-2026 · SPEC-22 T-22.1…T-22.4 Cartelera de la sala (`/tickets/board`) y Ajustes > Cartelera (`/settings/board`).
- 8-dic-2026 · SPEC-21 T-21.1…T-21.4 Canal en vivo (SSE) del Backend en Turnos en curso, Citas, Admisiones y Consultorio.
- 8-dic-2026 · SPEC-20 T-20.1…T-20.4 Equipos bloqueados, cierres que no llegaron y `pendingCloses` contra el Backend.
- 8-dic-2026 · SPEC-19 T-19.1…T-19.4 Entrada con código y PIN y consultorio del médico contra `/doctor/*`.
- 8-dic-2026 · SPEC-18 T-18.1…T-18.4 Registro de llegada y comprobante contra el Backend (Admisiones, Citas, Agenda).
- 8-dic-2026 · SPEC-17 T-17.1…T-17.5 Filtros de Citas en una fila, tarjeta de paciente, X propia en los buscadores.
- 8-dic-2026 · SPEC-16 T-16.1…T-16.4 Citas con un buscador, carga por jornada y scroll infinito por tarjeta.
- 8-dic-2026 · SPEC-15 T-15.1…T-15.5 Carga de la agenda, recalcular jornadas y purga contra el Backend.
- 7-dic-2026 · SPEC-14 T-14.1…T-14.5 Citas y Profesionales contra el Backend (parrilla, consultorio temporal y definitivo, 409 del cupo).
- 7-dic-2026 · SPEC-13 T-13.1/T-13.2 Servicios y Planes dicen que Turnetix se arma a la medida.
- 7-dic-2026 · SPEC-12 T-12.1…T-12.3 Demo con áreas, "Llamar siguiente" y TV al lado del panel.
- 7-dic-2026 · SPEC-11 T-11.1/T-11.2 Portada mejorada sin recargarla.
- 7-dic-2026 · SPEC-10 T-10.1…T-10.4 `/nosotros` rediseñada, logos y franja de aliados.
- 6-dic-2026 · SPEC-08 T-08.1/T-08.2 Demo interactiva del digiturno en `/demo`.
- 6-dic-2026 · SPEC-06 T-06.1/T-06.2 Página de inicio en `/`
  (`components/inicio/`), app instalada abre en `/auth/redirect`.
- 5-dic-2026 · SPEC-01 Backend local eliminado, contratos en `lib/contratos/`.
- 5-dic-2026 · SPEC-02 Auth.js delega en el Backend; token solo en el servidor.
- 5-dic-2026 · `proxy.ts` reenvía `/api/*` al Backend (+ pruebas).
- 5-dic-2026 · SDD, arquitectura, sistema de diseño y ADRs documentados.
- 5-dic-2026 · SPEC-04 fase 0: tokens base.

## Próximos pasos

1. Obtener URL/repo del Backend y cerrar SPEC-03 (T-03.1), luego T-02.3.
2. Decidir D-1/D-2/D-3 de SPEC-04 y empezar por `components/ui` y `AppShell`.
3. Con SPEC-03 resuelta, decidir SSE o WebSockets (SPEC-05).

## Registro

- 9-dic-2026 — SPEC-31 (SPEC-27 del Backend): Historial contra
  `/api/history` y Reportes contra `/api/reports/tickets` (traducción pura
  `lib/informes/backend.ts`, 5 pruebas). Reportes usa `summary` y
  `byProfessional` tal cual, filtros Consultorio y Código, tarjetas y PDF con
  el resumen; el PDF lleva solo el logo del negocio. Historial sin canal en
  vivo, etiquetas nuevas, "Movida de". Menú: llaves `history` y `reports`.
  T-24.7: en una sola columna la cajita del consultorio mide lo que lleva
  dentro (no a lo ancho). Sin probar a la vista (pide `admin`). `verify` en verde.

- 9-dic-2026 — SPEC-24 T-24.6 (segunda imagen del dueño): con una sola
  columna (hasta 7), "Consultorio" va dentro de la cajita azul sobre el
  número, la cajita es más ancha (cabe "ECOGRAFIA") y la persona va en un
  cuadro azul claro. Visto en `/pantalla/muestra?n=8`. `verify` en verde (1184).

- 9-dic-2026 — SPEC-24 T-24.5 (imagen del dueño): la cartelera pone hasta 7
  turnos en una columna y desde 8 los parte en dos parejas (8 = 4 + 4,
  12 = 6 + 6). Sin fila de títulos: "Consultorio" (o el título de cada
  columna) va dentro de la tarjeta sobre el número; la fila recién llamada
  lleva "En atención" en verde bajo el nombre. Visto en `/pantalla/muestra`
  con 6, 8 y 12. En 4:3 caben 12 a la vista (antes 15). `verify` en verde (1184).

- 9-dic-2026 — SPEC-30 (SPEC-26 del Backend): galería del negocio.
  Contrato `lib/contratos/galeria.ts`, traducción pura `lib/galeria/backend.ts`
  (10 pruebas). Ajustes → Cartelera → "Fondo de la sala" a lo ancho: Fábrica /
  Liso / De la galería, pestañas Imágenes y Videos, Subir con avance
  (`subirConProgreso`, XHR), Poner de fondo (va con "Guardar cambios"),
  Borrar (el que está de fondo avisa y relee la cartelera). `backgroundKind`
  no se manda en el PUT. Cartelera: video en el panel institucional, sin
  sonido y en bucle; si falla, primer cuadro; si no, liso. `media-src` con
  Cloudinary, cuerpo hasta 52 MB, `proxyTimeout` 180 s. Sin probar a la vista
  (pide `admin`). `verify` en verde (1184).

- 9-dic-2026 — T-03.2: lecturas de catálogo contra el Backend
  (`lib/api/catalogos-del-backend.ts`: `/services`, `/offices`,
  `/professionals[?all=true&date=]`, `/programs`, `/specialties`) en Turnos
  en curso, Operador, Abreviaturas y `useCatalogosDeTurnos` (Reportes,
  Historial, Histórico); `useNombresDeRespaldo` usa los inactivos de esas
  listas en vez de `/api/turnos/catalogo/nombres`. PIN de médicos y
  Consultorios ya estaban cambiados (el error que vio el Backend era del
  código commiteado). Lista completa de rutas viejas, con y sin equivalente:
  `docs/arquitectura/rutas-del-monolito.md`. `/medico` sin logo del negocio
  muestra la marca Turnetix (antes, imagen rota: los PNG del hospital ya no
  están). `verify` en verde (1174).

- 9-dic-2026 — SPEC-29 (SPEC-24 del Backend): logo del negocio. Contrato
  `lib/contratos/marca.ts`, traducción pura `lib/marca/backend.ts` (6
  pruebas). `useLogoDelNegocio` (una lectura por página): personal
  `GET /api/brand`, televisor `GET /api/screens/brand` (token del televisor
  en `proxy.ts`, `ContextoFuenteDelLogo` en `TvCliente`), sin sesión
  `/api/brand/logo/{codigo}` por el proxy (`/tv` al vincular y `/medico`).
  Cualquier fallo → logo de fábrica; la cartelera sigue con la cruz.
  Barra lateral: el logo en la tarjeta "Institución" (antes "SR").
  `brand.changed` → `marca.cambiada` con `logo`; `canal-en-vivo.ts` repinta
  sin pasarlo a la pantalla y relee el logo si el canal vuelve sin estar al
  día. Ajustes → Logo: `PUT /api/brand/logo` (`FormData`, `file`), revisión
  previa (PNG/JPG/WEBP, 5 MB), aviso de baja resolución, `configured: false`
  apaga "Subir", `DELETE` vuelve al original; mensajes del Backend tal cual.
  Se quitó `/api/marca`: manifiesto e ícono del iPhone con el logo de
  fábrica, el service worker ya no guarda el logo (`turnos-tv-v2`), el PDF
  baja el logo de Cloudinary (JPG/WEBP pasan a PNG por un lienzo), se borró
  `lib/backend/marca.ts` y el respaldo del proxy. Los PNG del logo del
  hospital (`public/img/logo/`) estaban borrados en la copia de trabajo:
  el logo de fábrica es ahora `public/img/turnetix-marca.png`. Visto en
  `/medico`: sin logo (404) sale el de fábrica, sin imagen rota. `verify`
  en verde (1174).

- 9-dic-2026 — SPEC-28 (SPEC-23 del Backend): el servidor genera el audio
  del llamado (Piper). El motor `servidor` de `motores-de-voz.ts` (que estaba
  filtrado) baja `GET /api/screens/voice/:id` en `/tv` (`proxy.ts` pone el
  token del televisor: `esRutaConTokenDelTelevisor`) y
  `GET /api/tickets/board/voice/:id` en `/pantalla` (Bearer del personal);
  `PantallaEnVivo` recibe `rutaDelAudio`. `fetch` → `blob` →
  `new Audio(objectURL)` con `voice.volume`, se libera al terminar. Corte de
  9 s (`MS_CORTE_SERVIDOR`); 503/404/4xx → voz del equipo, sin volver a pedir
  ese `voice.id` (400/401/403 se registran sin el texto). El audio se precarga
  al llegar el evento aunque otro esté sonando. Ajustes: `serverVoice` (solo
  lectura, `vozDelServidorDisponibleDesde`), aviso si no está instalada,
  "Escuchar" en la vista previa y por consultorio con
  `POST /api/settings/voice/listen[?officeId=]` (`pedirAudio` en
  `lib/api/cliente.ts`; 503 → aviso y `speechSynthesis`). 5 pruebas nuevas.
  Sin probar a la vista (pide `admin` y PIN). `verify` en verde (1170).

- 9-dic-2026 — T-03.2: "PIN de médicos" contra `GET /api/professional-pins`
  y `POST|PUT|PATCH|DELETE /api/professionals/:id/pin` (`PATCH` con
  `isActive`); traducción pura `lib/consultorio/pines-del-backend.ts` (el
  Swagger no describe la respuesta: acepta los nombres más probables).
  "Consultorios" contra `GET /api/offices?all=true`, `POST /api/offices` y
  `PATCH /api/offices/:id` (`name`, `serviceId`, `isActive`, `number`; el
  número de un consultorio nuevo va en un `PATCH` aparte porque el alta no lo
  recibe); `cuerpoDeConsultorio` en `lib/citas/backend.ts`. "Números que
  faltan" también. 5 pruebas. Inventario del resto en T-03.2. Sin probar a la
  vista (pide `admin`). `verify` en verde (1165).

- 9-dic-2026 — SPEC-27: Ajustes sin ventanas, al estilo de CliqCut. Prueba
  de usabilidad (recorrido de 5 tareas): volumen y sonido en ventanas
  distintas, "fondo" que mandaba de vuelta a Ajustes, columnas y
  abreviaturas con dos Guardar aunque el Backend las guarda juntas,
  televisores apretados en una ventana. Ahora `/admin/ajustes` es un índice
  y cada opción abre su sección en la misma página con `?seccion=&parte=`
  (`lib/ajustes/secciones.ts`, 4 pruebas; "atrás" vuelve al índice).
  Sala de espera (`SeccionSala`) en 3 pestañas: Cartelera (logo, columnas,
  abreviaturas, fondo; una barra "Guardar cambios" que sale con cambios),
  Sonido y voz (campana + volumen, y `TarjetaVozDelLlamado`) y Televisores.
  Agenda: `SeccionHorarios`, `SeccionCierreAutomatico`. Sistema:
  `SeccionNombres`, `SeccionRedDelHospital`. Piezas comunes en
  `app/admin/ajustes/piezas.tsx`. Se borró `VentanaPantallas`;
  `destinoEnAjustes` lleva a `?seccion=sala&parte=sonido|televisores` y las
  direcciones viejas `?abrir=pantallas` siguen sirviendo. Sin revisar a la
  vista (la página pide `admin`; Chrome no conectado). `verify` en verde (1160).

- 9-dic-2026 — SPEC-26 (SPEC-22 del Backend): voz del llamado. El texto lo
  arma el servidor. Contrato `lib/contratos/voz-del-llamado.ts`; traducción
  pura `lib/voz/backend.ts` (ajustes, piezas, `voice`, `voiceId` de la foto;
  8 pruebas). Canal: `ticket.called.voice` va en `turno.llamado` (`voz`, y
  la casilla lleva `vozId`), `voice.test` → `voz.prueba` con `voz`.
  Pantalla (`/pantalla` y `/tv`, `canalDelBackend`): dice `voice.text` con
  la cola y el portavoz que ya existían, una vez por `voice.id`
  (`LlamadosAnunciados`, `localStorage`), 20 s de vigencia (`caducaEn` en
  `ColaDeVoz`), campana previa según `voice.bell`; sin `voice`, campana si
  `soundEnabled`; la foto no suena y da por dichos los `voiceId` de hace
  más de 20 s (los recientes esperan su evento). Sin el motor `servidor`
  (el Backend aún no da audio): APK (`TurnosTTS`) y `speechSynthesis`.
  Ajustes: `VentanaVozDelLlamado` + `useVozDelLlamado` + `PiezasDeLaVoz`
  (piezas con subir/bajar/quitar/+, nombre, voz, velocidad, volumen,
  campana, frase general, por servicio, cómo se dice cada consultorio,
  vista previa a los 400 ms con ▶ en el navegador, Guardar con `version` y
  409, "Probar en los TV"). Se borró el `PanelVoz` del monolito y sus
  piezas (`FrasesPorAla`, `ConsultoriosDichos`, `EleccionDeVoz`,
  `escuchar-voz`, `BotonEscuchar`, `PastillaDePieza`). Sin probar a la vista
  (sin Backend). `verify` en verde (1156).

- 9-dic-2026 — SPEC-25 (SPEC-21 del Backend): grupos de televisores. La
  sesión anterior dejó `lib/contratos/grupos-de-televisores.ts` reescrito y
  el typecheck roto. Traducción pura `lib/pantallas/grupos-del-backend.ts`
  (grupo, cobertura `all`/`generalConsultation`, columna Servicio
  `program`/`specialty`/`programOrSpecialty`/`service`, aviso
  `uncovered-doctors`; 6 pruebas). `GET /screens` trae `groupId` y
  `cededTo`/`cededInUse` (`televisores-del-backend.ts`). Editor, PIN del
  grupo, "Usar el PIN general", activar y selector con las rutas del
  Backend; catálogo de `/api/services|programs|specialties` y consultorios
  de `/api/offices`. Panel Televisores: columna Grupo (solo con grupos),
  sección de grupos abajo y, con el PIN general cedido, el aviso y "Crear
  PIN general nuevo". La guía del Backend no estaba a mano: el contrato es
  el del archivo. Sin probar a la vista (sin Backend). `verify` en verde
  (1148).

- 9-dic-2026 — SPEC-24: en 1080p caben 12 y 14 turnos a la vista en dos
  columnas sin páginas (`HOLGURA_DE_FILA` 1,25 → 1,7, prueba nueva;
  captura `docs/diseno/cartelera-14-turnos.png`).

- 9-dic-2026 — SPEC-24: la cartelera (`/pantalla`, `/tv`) con el diseño de
  la imagen del dueño. Fondo azul claro con onda (`FondoDeLaSala`), cabecera
  con la cruz en círculo blanco, nombre, lema, hora y "Pantalla conectada"
  (`IndicadorConexion enLaSala`); tarjeta "Turnos en atención"
  (`TarjetaDeTurnos`) con títulos en franja clara y filas blancas con
  nombre en mayúsculas, línea entre columnas y cajita azul viva (la recién
  llamada en azul claro con cajita oscura); panel "Contenido institucional"
  (`PanelInstitucional`) con la foto de fondo elegida o, de fábrica,
  `public/img/pantalla/contenido-institucional.webp` (recortada de la
  imagen); sin pie. Mandos de sonido y pantalla completa solo al pasar el
  mouse o con foco; el aviso de sonido dice "Activar sonido". Captura en
  `docs/diseno/cartelera-spec-24.png`. `verify` en verde (1141).

- 9-dic-2026 — SPEC-23 (SPEC-20 del Backend): televisores. `proxy.ts` hace
  `POST /api/screens/link` y guarda el token en la cookie `turnos_televisor`
  (`HttpOnly`, `/api/screens`, 400 días; el Backend proponía `localStorage`,
  ADR-0002 manda); `board`/`stream` salen con ese Bearer, sin cookie 401
  `screen_not_linked`; `DELETE /api/screens/link` la borra. `/tv`
  (`TvCliente`) pinta `/api/screens/board` con el canal `/api/screens/stream`;
  401 o `screen.unlinked` → PIN; otros fallos siguen con la última cartelera.
  `IngresoConPin`: código del negocio (recordado, `useCodigoDelNegocio`
  común con `/medico`) + PIN de 3, `X-Device-Id` (`id-del-equipo.ts`),
  bloqueo con cuenta atrás, 429 con `Retry-After`, "Este es el {name}".
  Panel Televisores: PIN grande con el código del negocio, renombrar,
  desvincular, 404 relee; sin grupos ni PIN de demostración (monolito).
  Equipos bloqueados: `gate: screen` → "Televisor". Pura
  `lib/pantallas/televisores-del-backend.ts` (9 pruebas), 6 de proxy.
  SPEC-19 del Backend ya estaba en SPEC-22. Sin revisar a la vista: el panel
  del navegador no abrió `localhost`. `verify` en verde (1141).

- 9-dic-2026 — SPEC-22 (SPEC-19 del Backend): cartelera de la sala. Turnos
  en curso y `/pantalla` (vista previa y "Abrir pantalla") piden
  `/api/tickets/board`; `/pantalla` escucha `/api/realtime/stream`
  (`PantallaEnVivo` con `leerFoto` y `canalDelBackend`, 4 s de gracia al
  cierre normal; `office.freed` y `queue.changed` piden la foto). La casilla
  lleva `servicioEnLaSala`/`consultorioEnLaSala` (lo que ya resolvió el
  Backend) y `textoDeCelda` no recalcula; `ticket.called` trae los datos del
  paciente solo si vienen. Ajustes: Columnas, Abreviaturas y "Fondo de la
  cartelera" contra `GET/PUT /api/settings/board` (todo junto con
  `version`, 400 con el mensaje, 409 recarga), `useCarteleraDelNegocio`.
  Traducción pura `lib/cartelera/backend.ts` (9 pruebas), contrato
  `lib/contratos/cartelera.ts`. `/tv` sigue con su canal propio. `verify` en
  verde (1126).

- 8-dic-2026 — SPEC-21 (SPEC-18 del Backend): canal en vivo por SSE. El
  navegador abre `/api/realtime/stream` (personal) o `/api/doctor/stream`
  (médico) en su origen y `proxy.ts` pone el Bearer: el token no va en la
  URL. Cliente propio sobre `fetch` (`lib/api/canal-en-vivo.ts`, sin
  dependencia nueva) que manda `Last-Event-ID`, reabre en silencio tras el
  cierre de 4-6 min (`retry`), vigía de 65 s, rehace al volver la pestaña con
  25 s sin nada, 401 → login (personal) o PIN (médico), 403 → no reabre, 503
  → `Retry-After`. Lector SSE y traducción de eventos puros
  (`lib/tiempo-real/`, 9 pruebas): `ticket.called` → `turno.llamado`, etc.,
  así las pantallas no cambiaron. `useRecargaEnVivo` usa el canal nuevo
  (agrupa 300 ms, relee con `upToDate: false`, sin canal cada 15 s): Turnos
  en curso, Citas, Historial, Operador y Admisiones (con paciente a la
  vista). Consultorio sin la relectura de 5 s: relee con lo de su
  consultorio y su fila; `session.closed` → PIN. `proxyTimeout: 70000` en
  `next.config.js` (Next cortaba a los 30 s sin datos). El TV sigue con su
  canal propio. `verify` en verde (1117).

- 8-dic-2026 — SPEC-20 (SPEC-17 del Backend): "Equipos bloqueados" contra
  `/blocked-devices` (cada 20 s): tarjetas con equipo, "Navegador {code}",
  red por `network`, pista `looksLike`, cuenta regresiva (sale sola al
  vencer) y Desbloquear con confirmación (`/unlock`; 404 quita la tarjeta,
  400 relee, 403 "No tienes acceso"). Historial
  `/blocked-devices/history?hours=24|72|168&limit=100` con vistas Bloqueos
  e Intentos (filtro local por código o IP). El aviso del panel usa el
  mismo hook (`components/seguridad/useBloqueosActivos.ts`). "Turnos en
  curso": aviso de `/tickets/unrecorded-closes` (cada 30 s, "Ya lo revisé"
  = `DELETE`), fuera del tablero para que salga aunque este no cargue.
  Consultorio: "Atendido"/"No se presentó" sin red o con 408/429/5xx van a
  la cola local (`useColaSinRed`, `lib/consultorio/cola-sin-red.ts`), se
  reenvían cada 10 s y al volver la red; "Siguiente" manda `pendingCloses`
  (máx. 50). Adaptadores puros `lib/seguridad/equipos-bloqueados.ts` y
  `lib/consultorio/cierres-sin-registrar.ts` (9 pruebas). Se quitaron las
  rutas del monolito `/api/seguridad/bloqueos-de-pin` y
  `/api/turnos/cierres-sin-registrar`. `verify` en verde (1108).

- 8-dic-2026 — SPEC-19: consultorio del médico contra el Backend. `/medico`
  pide código del hospital (se recuerda en el equipo; por defecto
  `TURNOS_CODIGO_DEL_NEGOCIO`) y PIN → `POST /api/doctor/session`.
  `proxy.ts` hace ese ingreso él mismo y guarda el token en la cookie
  `turnos_medico` (`HttpOnly`, `/api/doctor`, 12 h); el navegador recibe la
  respuesta sin token. Las demás `/api/doctor/*` salen con ese Bearer (nunca
  el del personal); `DELETE` borra la cookie. `/consultorio` nuevo
  (`ConsultorioClient`, `useEscritorio`, `PiezasDelConsultorio`,
  `AgendaDelMedico`): `desk` cada 5 s y tras cada acción, `openTicketId`
  siempre, `confirm_call` con diálogo y `confirmedFor`, `stale_screen`
  avisa y recarga, 404 de `next`, 503, 401 → `/medico`, `outOfUse` apaga
  llamar/repetir/volver a llamar, agenda de otro día con `?date=`. Lógica
  pura `lib/consultorio/escritorio.ts` y `sesion-del-medico.ts` (9 pruebas),
  3 pruebas de proxy. Se borraron los componentes del consultorio del
  monolito (cola sin red, SSE, buscador). `verify` en verde (1102).

- 8-dic-2026 — SPEC-18 (SPEC-13 del Backend): "Registrar llegada" en
  Admisiones, Citas y Agenda llama a `POST /api/appointments/:id/arrival`
  (sin pregunta previa) y abre el comprobante común
  (`components/citas/ComprobanteDeLlegada.tsx`): código en grande,
  consultorio, médico, hora, pacientes antes, "Llegó tarde" y "Ya tenía su
  llegada registrada". "Ver comprobante" con `GET /api/tickets/:id/receipt`.
  Admisiones busca con `POST /api/appointments/search { document }`. Las
  citas traen `turno` (código + "En espera"/"Llamado") y
  `noSeAdmisionaPorque`; "Cambiar profesional" deshabilitado con
  `cannotMoveReason`. Adaptador puro `lib/citas/llegada.ts` (5 pruebas),
  contrato `lib/contratos/llegada.ts`. Se dejaron las rutas del monolito
  `/api/turnos/citas` y `/api/turnos/citas/llegada`. `verify` en verde (1090).

- 8-dic-2026 — Pantallas internas sin título ni descripción en el lienzo
  (`AppShell`): el nombre ya está en las migas de arriba y en la barra del
  móvil; quedan solo para el lector de pantalla (`sr-only`). El contenido
  sube unos 90 px. `verify` en verde (1085).

- 8-dic-2026 — SPEC-17: Citas con Buscar · Jornada · Servicio en una fila
  de 40 px (`PestanasDeJornada compacta`). Al buscar un paciente sale su
  propia tarjeta (`separarPorCoincidencia`, 2 pruebas) con "Confirmar
  llegada" a un clic; si lo buscado solo está en la otra jornada, salta sola
  y lo avisa; "/" enfoca el buscador. X del navegador escondida en
  `globals.css`; `Entrada type="search"` trae lupa y X propia
  (`components/ui/campo-de-busqueda.tsx`, Escape borra); todos los
  buscadores pasan a `type="search"`. Muestra en `/muestra-ui`. `verify` en
  verde (1085).

- 8-dic-2026 — SPEC-16 (SPEC-12 del Backend): Citas con un solo buscador
  ("Paciente, cédula, médico o consultorio", `q` a los 300 ms) y servicio por
  `serviceId`. Cada cambio de fecha, pestaña, texto o servicio pide
  `/api/appointments/schedule?date&shift&q&serviceId`; barra y pestañas con
  los números del Backend; "Hay resultados en la otra jornada". Tarjetas de
  alto fijo con scroll propio: páginas de 10 en
  `/api/appointments/schedule/:professionalId` (sin dobles ni repetidas).
  Adaptador puro `lib/citas/agenda-por-tarjetas.ts` (7 pruebas), que también
  arma el `HorarioDia` para el alta y "Nueva cita". Se quitaron "Día
  completo", la lista aparte de pacientes y "Fuera de horario". `verify` en
  verde (1083).

- 8-dic-2026 — Ventanas al estilo de CliqCut, en todas a la vez
  (`components/ui/Modal.tsx`, `PasosDeVentana.tsx`): esquinas amplias, título
  en negrita, X de 44 px, fondo oscuro con desenfoque, pie blanco con botones
  parejos (`BOTONES_DEL_PIE`). Pasos en píldoras: en curso con borde azul,
  hechos en azul lleno con palomita, tres visibles y la tira se corre sola.
  Ejemplo en `/muestra-ui` (abre la ventana y avanza). `verify` en verde (1076).

- 8-dic-2026 — SPEC-15 (SPEC-10 del Backend): "Cargar agenda" sube
  `file` a `/api/appointments/import`; 409 `past-day` pregunta con `message`
  y `dates` y reenvía con `confirmPastDays`; el 201 muestra `result` (tono,
  `hiddenNotice`, `notices`) y los rechazos por fila. Profesionales:
  "Recalcular jornadas" (`/api/professionals/shifts/recalculate`). Citas:
  "Anonimizar datos" solo para ADMIN (`/api/appointments/purge`). Adaptador
  puro `lib/citas/carga-del-backend.ts` (10 pruebas).
  `proxyClientMaxBodySize: '11mb'` para que el reporte de 10 MB no llegue
  cortado. Se quitó la pregunta de consultorios sin número tras la carga
  (rutas del monolito). `verify` en verde (1076).

- 8-dic-2026 — SPEC-06: cabecera pública al estilo de agentsapp.ar
  (`components/inicio/Cabecera.tsx`): transparente arriba, píldora blanca
  flotante con desenfoque y sombra al bajar; enlaces en píldora. Franja de
  aliados más pequeña (logos de 96 px). `verify` en verde (1066).

- 8-dic-2026 — SPEC-10: franja de aliados al estilo de agentsapp.ar
  ("Instituciones que confían en nosotros"): fondo blanco, título gris
  centrado, logos en gris que toman color al pasar el mouse. Quieta hasta 5
  logos; con más se desliza (`animate-logos-desliza`, reemplaza
  `cinta-cruza`). En `/` y `/nosotros`. `verify` en verde (1066).

- 7-dic-2026 — Login: las llaves de sección del Backend (`appointments`,
  `agenda`, `action:change-professional`...) se traducen a rutas del menú al
  entrar (`lib/backend/adaptador-ingreso.ts`). Antes un operador con
  secciones quedaba sin pantalla y volvía al login. El log `[auth] login 200`
  muestra las secciones. `.env` arreglado (`TURNOS_API_URL` al túnel).
  `verify` en verde (1066).

- 7-dic-2026 — SPEC-14 (SPEC-09 del Backend): Citas pide
  `/api/appointments/schedule`; "Cambiar consultorio" usa
  `temporary-office` / `usual-office` con `onConflict` tras el 409
  (`{ conflicts }`); tarjetas con `/api/office-assignments` y su `label`;
  Profesionales con `/api/professionals?all=true&date=`, `shifts-today`,
  `PUT programs|specialties` y la ficha en inglés. Adaptador puro
  `lib/citas/backend.ts` (11 pruebas). Permisos aceptan las llaves
  `action:change-professional` y `professionals`. Crear, cancelar, admisionar
  y "Cambiar profesional" siguen con rutas del monolito. `verify` en verde (1065).

- 7-dic-2026 — SPEC-13: `components/inicio/ALaMedida.tsx`. Servicios: "Se
  adapta a cada área" (6 áreas + "¿Otra área o un módulo nuevo?") en lugar
  de "Todos los módulos", que repetía la lista; cierre con `BandaDeContacto`.
  Planes: "Arma tu plan a la medida" (televisores para otras áreas, más
  consultorios, integración, módulos a la medida) bajo los planes, en lugar
  de las ventajas genéricas; cierre con `BandaDeContacto`. `verify` en verde.

- 7-dic-2026 — SPEC-12: prueba de usabilidad de `/demo` (el TV quedaba fuera
  de la vista al llamar; 3 clics por llamado). Ahora TV y panel lado a lado
  desde 1280 px, "Llamar siguiente" en un clic (`llamarSiguiente`), áreas
  Consulta / Toma de exámenes / Entrega de resultados (`AREAS`, voz con el
  lugar), pasos de uso arriba, aviso de voz tras el primer llamado y cierre
  con `BandaDeContacto`. 4 pruebas nuevas. `verify` en verde.

- 7-dic-2026 — SPEC-11: portada con "Ver la demo" y 3 datos (web, voz,
  integración); "Así funciona" en 3 pasos reemplaza a Beneficios; portátil
  con menús reales y 3 funciones; banda "Hablemos de tu institución" común
  (`BandaDeContacto` en `piezas.tsx`) al final de `/` y `/nosotros`.
  `verify` en verde (1050).

- 7-dic-2026 — SPEC-10: Integraciones deja claro que Turnetix se integra con
  cualquier sistema de salud (Salud Plus es el ya integrado). `verify` en verde.

- 7-dic-2026 — SPEC-10: la franja de aliados muestra cada institución una
  sola vez (entra por la derecha, sale por la izquierda). Esquema de
  Integraciones en filas, logo de Salud Plus a 170 px. `verify` en verde.

- 7-dic-2026 — SPEC-10: franja de aliados al estilo CliqCut (banda azul
  inclinada, logo + nombre, cruz entre aliados) en `/nosotros` y bajo la
  portada de `/`. Logos en `public/img/nosotros/` (hospital y Salud Plus de
  saludplus.co). Bloque Integraciones en azul claro. `verify` en verde (1050).

- 7-dic-2026 — SPEC-10: `/nosotros` rediseñada: portada con 2026 y
  Nubitech, cinta animada de instituciones (`nosotros/CintaDeInstituciones`,
  se pausa con el mouse y con reducir movimiento), historia, lo que nos
  distingue (web, integraciones, soporte, seguridad), bloque Salud Plus (solo
  lectura), cómo trabajamos, principios, misión/visión y cierre. Logos
  pendientes (sello con iniciales mientras tanto). `verify` en verde (1050).

- 6-dic-2026 — SPEC-09: tarjetas de planes con el formato del bosquejo
  (Plan completo / Plan esencial, foto y 4 destacados). Fotos en
  `public/img/planes/`. Pendiente D-2: foto del portátil con módulos reales.

- 6-dic-2026 — SPEC-07: Ajustes del negocio contra `/api/settings`,
  `/api/settings/close-rules` y `/api/settings/section-names` (adaptador
  `lib/ajustes-del-negocio/backend.ts`). Version en cada PUT, 409 recarga.
  Pantalla del operador solo manda volumen. Menú con nombres del Backend.
  Voz, columnas, abreviaturas y fondo apagados: el Backend no los guarda.
  `verify` en verde (1050).

- 6-dic-2026 — Páginas públicas separadas: `/`, `/nosotros`, `/servicios`,
  `/demo`, `/planes`, `/contacto` (antes una sola con anclas). Nueva
  `/planes` (SPEC-09): Digiturno + TV y Solo digiturno, tabla comparativa
  con funciones reales. Pie "© Turnetix · by Nubitech". Correo abre Gmail.

- 6-dic-2026 — Demo en página aparte `/demo` con paso a paso (admisión,
  espera, llamado, pantalla y voz, atención) y cómo se conectan los equipos;
  sin "Explorar libremente". Contáctanos sin formulario: WhatsApp
  +57 320 568 5222 y nubitechsoluciones@gmail.com (D-1 de SPEC-06). Pie sin
  enlaces. `NEXT_PUBLIC_CONTACTO_CORREO` ya no se usa.

- 6-dic-2026 — SPEC-08: sección "Demo" en la página de inicio (menú,
  `components/inicio/SeccionDemo.tsx`): televisor de la sala + panel del
  operador con 5 pacientes ficticios, llamar/rellamar/completar, recorrido
  guiado, silenciar. Sonido: campana (`sonarCampana`) y voz del navegador
  (`vozParaHablar`, latina de mujer); sin voz en español, solo campana.
  Lógica pura en `lib/demo-digiturno/demo.ts`. `verify` en verde (1043).

- 6-dic-2026 — SPEC-07: Servicios, programas y especialidades contra
  `/api/services`, `/api/programs`, `/api/specialties` (adaptador
  `lib/catalogo-del-medico/backend.ts`). `TURNOS_API_URL` acepta `/api` al
  final (el login pedía `/api/api/auth/login`). `MissingSecret` ya no sale:
  `.env` tiene `NEXTAUTH_SECRET`. `verify` en verde.

- 6-dic-2026 — Página de inicio pública (SPEC-06) según los bosquejos:
  Inicio, Sobre nosotros, Servicios, Contáctanos. Fotos recortadas de los
  bosquejos en `public/img/inicio/`. Nueva foto del login, entera en el panel.
  `verify` en verde.

- 6-dic-2026 — Frontend conectado al Backend DigiTurno (ngrok, `.env.local`).
  Login adaptado (`lib/backend/adaptador-ingreso.ts`), renovación del token,
  respaldos para rutas que el Backend aún no tiene. `verify` en verde.

- 5-dic-2026 — Bases del proyecto: auditoría de las 3 referencias, SDD,
  limpieza del Backend local, sesión y proxy contra Backend externo, tokens de
  diseño. `.claude/agents/*.md` (modificados por el usuario, sin commitear)
  aún describen el monolito y no se tocaron.
