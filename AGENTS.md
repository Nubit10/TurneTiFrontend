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
   tablero, el estado y el registro; actualiza la spec. Si cambió una
   funcionalidad, cambia también el Backend (regla 11). Sube los cambios a
   `main` (regla 12).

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

1. **Este repositorio es solo Frontend** (el Backend está al lado, regla 11). Nada de Prisma, PostgreSQL, ORM, migraciones ni route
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
11. **Frontend y Backend se cambian juntos** (regla del dueño, 23-dic-2026; reemplaza
    la de dejar solo un prompt). El Backend está en la carpeta de al lado,
    `TurneTiFrontend backend` (`Nubit10/TurneTixBackend`). Al recibir un trabajo,
    preguntar **«¿Vamos a trabajar en ambos o solo en el Frontend?»**, salvo que ya lo
    haya dicho. Con «ambos»: cambiar también el Backend, con las reglas y la spec de su
    `AGENTS.md`, correr sus pruebas y comprobar que rutas y campos cuadren
    (`tests/datos/rutas-del-backend.json` contra `/api/docs-json`). Allá, commit y push
    solo cuando el dueño lo pida. Con «solo el Frontend»: si algo hace falta del Backend,
    dejar `docs/backend/prompt-<tema>.md` y anotarlo en Pendientes.
12. **Todos los cambios se suben siempre a `main`, sin preguntar** (regla del
    dueño, 23-dic-2026). Al terminar, con `npm run verify` en verde: commit en
    `main` y `git push turnetix main`. Sin ramas aparte ni pull requests, salvo
    que el dueño los pida. El remoto es `turnetix` (`Nubit10/TurneTiFrontend`);
    `origin` es el monolito viejo y no se toca. Ahí también sube otra persona:
    antes, `git fetch turnetix` y traer lo suyo; nunca `--force`. Los `.env` y
    los datos de pacientes no se suben.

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
`TURNOS_USUARIOS_DE_PRUEBA` dice quién ve «Simulación» (SPEC-62).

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
| SPEC-23 Televisores | en progreso: conectada; falta la prueba por el túnel con `admin`; D-1 pasó a la SPEC-60 |
| SPEC-24 Diseño de la cartelera | en progreso: hecho; falta que el dueño lo revise en el televisor; D-1, D-2 |
| SPEC-25 Grupos de televisores | reemplazada por SPEC-34 (el Backend quitó los grupos y el PIN general) |
| SPEC-26 Voz del llamado | en progreso: conectada; falta la prueba por el túnel con `admin` y un PIN |
| SPEC-27 Ajustes en páginas | en progreso: hecha; falta que el dueño la revise (sin verla a la vista: pide `admin`) |
| SPEC-28 Audio de la voz desde el servidor | en progreso: conectada; falta la prueba por el túnel con `admin` y un PIN |
| SPEC-29 Logo del negocio | en progreso: conectada; falta la prueba por el túnel con `admin` |
| SPEC-30 Galería del negocio (fondo con imagen o video) | en progreso: conectada; falta la prueba por el túnel con `admin` |
| SPEC-31 Historial y Reportes | en progreso: conectada; falta la prueba por el túnel con `admin` |
| SPEC-32 Entregar turno y Ventanilla | en progreso: conectada; falta la prueba por el túnel con `admin` y dos operadores |
| SPEC-33 Estadísticas | en progreso: conectada; falta la prueba por el túnel con `admin.prueba` |
| SPEC-35 Rediseño de Televisores (UX) | en progreso: hecho (dos vueltas); falta la prueba con personas (T-35.8) |
| SPEC-36 Modo de prueba sin Backend | retirada (el dueño pidió quitarlo del login) |
| SPEC-37 Integraciones y guía para desarrolladores | en progreso: conectada; guía rediseñada (T-37.6); falta la prueba por el túnel con `admin` |
| SPEC-34 Salas y diseño del televisor | en progreso: conectada; falta la prueba por el túnel con `admin.prueba` |
| SPEC-38 Pantalla solo de publicidad | en progreso: conectada; falta la prueba por el túnel con `admin` |
| SPEC-40 Entrar sin el código del negocio | en progreso: conectada; falta la prueba por el túnel con `admin.prueba` |
| SPEC-41 Pantalla de vinculación del televisor | en progreso: hecha; falta que el dueño la vea en el televisor |
| SPEC-42 Traer la agenda del sistema del negocio | en progreso: conectada; falta la prueba por el túnel con `admin` |
| SPEC-43 Televisor por consultorios y varios aparatos | en progreso: conectada; falta la prueba por el túnel con `admin` |
| SPEC-44 Entrar con el usuario del sistema del negocio | retirada por la SPEC-65 (el dueño: solo se entra con cuentas de Turnetix) |
| SPEC-45 Vista del médico | en progreso: hecha; falta que el dueño la revise y la prueba con un PIN de médico |
| SPEC-46 Traer la agenda de Salud Plus | en progreso: conectada; falta la prueba por el túnel con `admin` y credenciales de Salud Plus |
| SPEC-47 Ventanillas de admisiones y envío al consultorio | en progreso: conectada; falta la prueba por el túnel con `admin` |
| SPEC-48 Sin códigos ni números de turno | en progreso: hecha; falta la prueba por el túnel con `admin` y un PIN, y la fase 2 del Backend |
| SPEC-49 El Frontend usa todo lo que tiene el Backend | hecha y probada en local contra la fase 2; D-2 cerrada con SPEC-51 |
| SPEC-51 Nombre real del negocio en el televisor y Turnos en curso sin Reportes | hecha y probada en local; necesita la SPEC-45 del Backend |
| SPEC-52 Un solo lugar para cada cosa y pantallas que no se contradicen | hecha y probada en local; necesita la SPEC-46 del Backend (el 3010 ya la tiene) |
| SPEC-53 Del portero al consultorio: admisión obligatoria, admisiones por portero y ventanilla fija o elegida al entrar | hecha y probada en local; necesita la SPEC-47 del Backend (el 3010 ya la tiene) |
| SPEC-54 Prueba de usabilidad de cada flujo | hecha y probada en local; necesita la SPEC-48 del Backend (el 3010 ya la tiene); «Registro de llegada» y «Agenda de citas» se quedan separadas (el dueño, 22-dic-2026) |
| SPEC-80 La publicidad no se cobra, y la guía de la VPS | hecha y probada en local; necesita la SPEC-66 del Backend (el 3010 ya la tiene); falta correr la guía en la VPS |
| SPEC-79 Alta de un cliente por pasos con sus sedes y administradores, y «Tus sedes» para quien administra varias | hecha y probada en local; necesita la SPEC-65 del Backend (el 3010 ya la tiene); falta que el dueño la revise |
| SPEC-78 Periodo gratuito | hecha y probada en local; necesita la SPEC-64 del Backend; falta que el dueño la revise |
| SPEC-77 Cada dirección con el nombre de su pantalla, y Admisión para el administrador | hecha y probada en local; no pide nada al Backend; falta que el dueño la revise |
| SPEC-76 Admisión por pasos: quién llegó, a dónde va y confirmar | hecha y probada en local; no pide nada al Backend; falta que el dueño la revise |
| SPEC-75 Salas como chips en el televisor, funciones de las ventanillas y el portero elige la ventanilla | hecha y probada en local; necesita la SPEC-63 del Backend (el 3010 ya la tiene); falta que el dueño la revise |
| SPEC-74 Piso, sala de espera, consultorios y ventanillas: «Salas y televisores» por pisos | hecha y probada en local; necesita la SPEC-62 del Backend (el 3010 ya la tiene); falta que el dueño la revise |
| SPEC-73 Una sola lista por televisor: consultorios y ventanillas | reemplazada por la SPEC-74: el televisor ya no marca lugares uno por uno, marca salas de espera de su piso |
| SPEC-72 Tickets con institución y rol, alta de una institución en dos pasos y «Mi plan» | hecha y probada en local; necesita la SPEC-60 del Backend (el 3010 ya la tiene); falta que el dueño la revise |
| SPEC-71 El chat del soporte en vivo: escribiendo, en línea y saludo automático | hecha y probada en local; necesita la SPEC-59 del Backend (el 3010 ya la tiene) |
| SPEC-70 El dueño fija el horario del soporte y los días que cierra; fuera de servicio se ve cerrado | hecha y probada en local; necesita la SPEC-58 del Backend, v2 (el 3010 ya la tiene); falta el aviso en un celular real (necesita HTTPS) |
| SPEC-69 Auditoría completa: ataques, pantallas por rol y velocidad | hecha y probada en local; necesita la SPEC-57 del Backend; faltan `nginx -t` en la VPS y un televisor real en vertical |
| SPEC-68 «Mis sedes»: el dueño de una institución entra a cada una | hecha y probada en local; necesita la SPEC-56 del Backend (el 3010 ya la tiene); falta que el dueño la revise |
| SPEC-67 Panel del dueño de Turnetix: clientes, planes, pagos y usuarios | hecha y probada en local; necesita la SPEC-56 del Backend (el 3010 ya la tiene); falta que el dueño lo revise |
| SPEC-66 Soporte técnico con tickets y avisos | hecha y probada en local; necesita la SPEC-55 del Backend (el 3010 ya la tiene); falta el aviso en un celular real (necesita HTTPS) |
| SPEC-65 Usuarios más claro, sin «Mi cuenta», y el dibujo del lugar en el televisor | hecha y probada en local; necesita la SPEC-54 del Backend (el 3010 ya la tiene); falta que el dueño la revise |
| SPEC-64 Cuatro voces para elegir y velocidad con números | hecha y probada en local; necesita la SPEC-53 del Backend (el 3010 ya la tiene); falta que el dueño oiga al Mateo nuevo |
| SPEC-63 La cartelera del 1 al 10 y sin huecos | hecha y probada en local, también en la liviana; falta verla en el televisor |
| SPEC-62 Simulación de la sala para el usuario de prueba | hecha y probada en local; falta que el dueño la oiga en Chrome o Edge |
| SPEC-61 Cartelera liviana en `/tv` | en progreso: hecha y vista contra el Backend real; faltan vincularla con `admin` y un televisor real |
| SPEC-60 App del televisor y cartelera fija | en progreso: hecha, con el parche de Android aplicado; faltan compilar la app y el televisor real |
| SPEC-59 Ajustes: Cartelera (Fondo y Logo) y Sonido y voz por apartados | hecha; probada con el Backend simulado; falta que el dueño la revise en su base |
| SPEC-58 Formatos de carga y citas sin documento | hecha; probada con el Backend simulado; falta la prueba con el real (SPEC-49 del Backend) |
| SPEC-57 Barra de arriba, sin menú lateral, para admisionista, portero y médico | hecha y probada en local; falta que el dueño la revise en su base |
| SPEC-56 Ficha del usuario en dos pasos | hecha y probada en local; falta que el dueño la revise en su base |
| SPEC-55 Admisión y Atención en pestañas, «Ventanillas», y copia vieja en el televisor | hecha y probada en local; al Backend solo se le piden textos; falta que el dueño la revise con una admisionista |
| SPEC-50 Módulo de Admisiones y flujos sin duplicar | hecha y probada en local; v2: lo que muestra un televisor se cambia siempre, necesita la SPEC-44 v2 del Backend (el 3010 ya la tiene); falta que el dueño la pruebe en su base |
| SPEC-39 Admisiones (admisionista y portero) | en progreso: conectada; falta la prueba por el túnel con `admin`; D-1 (campos de `/users`) |

## Tablero de tareas

### Bloqueadas
- T-07.16 Prueba de «Nombre en la pantalla» por el túnel (8 pasos de la guía del
  Backend: «Obstetricia» en CONS 05 cambia el televisor sin recargar; la voz y el
  comprobante lo dicen sin el 5; con número 7 sigue el nombre y al borrarlo sale el
  7; cargar la agenda no lo duplica; 41 caracteres y «123» dan error; crear con
  número, sala y nombre). **Falta:** la contraseña de `admin`.
- T-48.6 Prueba de SPEC-48 por el túnel: servicio sin prefijo; entregar turno a
  Ana Pérez en Caja, repetirla (aviso y «Registrar otra vez»); llamarla en Turnos
  por servicio y verla y oírla en el TV; cerrar y casilla libre; con la columna
  Paciente apagada el TV sigue diciendo a quién llaman; «Repetir» anuncia otra
  vez; ningún código en pantallas, comprobante ni reportes; PIN del médico y
  vinculación del TV iguales. **Falta:** la contraseña de `admin` y el PIN de un
  médico.
- T-47.8 Prueba de SPEC-47 por el túnel (9 pasos de la guía del Backend: tres
  televisores —solo consultorios, solo admisiones, los dos— y no deja apagar
  ambos; admisionista con 2 consultorios; portero registra sin tocar el
  módulo; el llamado sale solo en los TV con admisiones; enviar y ver «De
  admisiones» en la fila del médico; cambiar destino hasta que el médico
  llama; «Registrar y enviar» con la fila vacía). **Falta:** la contraseña de
  `admin` y el PIN de un médico.
- T-46.5 Prueba de SPEC-46 por el túnel (pasos 1-5 de la guía del Backend:
  conector genérico abre en «Otro sistema», Salud Plus con datos inventados
  → «no aceptó el clientId o el secreto» sin guardar, guardar sin secreto →
  error junto a Secreto, credenciales reales de `api-pruebas` con enlazar y
  sincronizar, recargar → «guardado»). **Falta:** la contraseña de `admin` y
  credenciales de Salud Plus.
- T-34.9 Prueba en un TV vinculado por el túnel: videos e imágenes llenan
  su sección sin franjas en varios tamaños; cambiar el diseño sin reiniciar
  el video. **Falta:** la contraseña de `admin`.
- T-43.5 Prueba de SPEC-43 por el túnel (pasos 1-7 de la guía del Backend;
  lo que muestra cada televisor cambió con la SPEC-73: televisor con 2 consultorios, 2
  aparatos «2 aparatos · 2 conectados», 3.er consultorio sin recargar, «Con
  voz» apagado en uno y «Probar en los TV», desvincular uno, «Elegir
  consultorios» y «Todo el negocio», 4.º aparato rechazado). **Falta:** la
  contraseña de `admin`.
- T-42.4 Prueba de SPEC-42 por el túnel (pasos 1-5 de la guía del Backend:
  conexión con `appointments:write`, «Traer la agenda» con URL inventada →
  error en rojo, ruta `data.citas` → error junto a «Ruta de la lista»,
  recargar → secretos «Guardado ✓», «Sincronizar ahora» cambia el estado
  solo). **Falta:** la contraseña de `admin`.
- T-40.7 Prueba de SPEC-40 por el túnel (pasos 1-5 de la guía del Backend:
  `/tv` sin token con código y QR, «Vincular televisor» pasa el TV a la
  cartelera en ≤ 3 s, «Cambiar aparato» devuelve el primero al código,
  código inventado → 400, «Generar los PIN nuevos» y entrar en `/medico`
  con el PIN en minúsculas y sin guion; escanear el QR con un celular).
  **Falta:** la contraseña de `admin.prueba`.
- T-39.7 Prueba de SPEC-39 por el túnel (pasos 1-5 de la guía del Backend:
  salas, puestos y usuarios; portero con Enter-Enter, repetido y Deshacer;
  la admisionista llama y solo el TV de esa sala lo dice; doble toque sin
  error; «cualquier orden» llama a la tercera; portero sin otras secciones y
  Admisiones fuera de Ventanilla). **Falta:** la contraseña de `admin`.
- T-38.4 Prueba de SPEC-38 por el túnel (pasos 1-8 de la guía del Backend:
  "Solo video" con etiqueta y aviso, el TV cambia sin recargar, sin
  encabezado, llamado que no sale ni suena en el TV de publicidad, tres
  apagadas no se deja, "Solo imágenes" y "Video + imágenes", volver a
  Turnos, aplicar a toda la sala). **Falta:** la contraseña de `admin`.
- T-37.5 Prueba de SPEC-37 por el túnel (pasos 1-10 de la guía del Backend:
  estado vacío, "Nueva conexión" con plantilla y webhook.site, secretos y
  `.env`, operador sin la sección, "Probar webhook", `curl /me` → "En uso",
  cita por la API sin datos del paciente en el evento, entregas con 500 y
  Reintentar, rotar llave, apagar, `/desarrolladores` en incógnito, borrar).
  **Falta:** la contraseña de `admin` y el túnel en `TURNOS_API_URL`.
- T-34.7 Prueba de SPEC-34 por el túnel (13 pasos de la guía del Backend:
  crear sala y piso, televisores con su PIN, vincular `/tv` con `prueba`,
  "Conectado como…", diseño con video e imágenes, "Aplicar a toda la sala",
  arrastrar salas y televisores, cambio en vivo sin recargar, desconectar y
  borrar). **Falta:** la contraseña de `admin.prueba` y poner en
  `TURNOS_API_URL` el túnel de la guía (`9eba-…ngrok-free.app/api`; el
  `.env` lo cambia el usuario).
- T-33.4 Prueba de SPEC-33 por el túnel (pasos 1-5 de la guía del Backend:
  Estadísticas carga hoy, 1-10 dic con 10 días en la gráfica y tablas por
  servicio, médico y Ventanilla, filtro Consulta externa, 93 días con el
  mensaje del servidor, operador sin la sección). **Falta:** la contraseña
  de `admin.prueba` y poner en `TURNOS_API_URL` el túnel de la guía
  (`49ca-…ngrok-free.app/api`; el `.env` lo cambia el usuario).
- T-32.5 Prueba de SPEC-32 por el túnel (pasos 1-7 de la guía del Backend:
  Caja con Ventanilla 1 y 2, dos operadores con "Ventanilla" y uno con
  "Entregar turno", CAJ-001…003 con "2 antes", dos navegadores en vivo,
  llamados a la vez, "lo está usando…", Repetir/Atendido/No se presentó).
  **Falta:** la contraseña de `admin`; las casillas de los operadores se
  marcan en el Backend mientras Usuarios siga en `/api/usuarios` (T-03.2).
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
- Logo, fotos y videos: el Backend de este equipo no los recibe porque `CLOUDINARY_*` está vacío en su
  `.env` (SPEC-29). Lo pone el dueño; luego, reiniciar el 3010.
- SPEC-69 T-69.8 y T-69.9: probar `deploy/nginx/turnetix.conf` con `nginx -t` en la VPS (aquí no hay
  nginx) y ver un televisor real en vertical. La lista para salir a internet: `docs/despliegue.md`.
- SPEC-67 T-67.6, SPEC-68 T-68.5 y SPEC-72: que el dueño revise su panel, el alta en dos pasos, «Mis sedes» y «Mi plan».
- SPEC-66 T-66.9 y SPEC-70 T-70.5: un aviso real en el celular del dueño, con HTTPS y el dominio definitivo.
- SPEC-65 T-65.6: que el dueño revise Usuarios y vea los dibujos en un televisor.
- SPEC-64 T-64.4: que el dueño oiga al Mateo nuevo en Ajustes → Sonido y voz → Voz.
- SPEC-63 T-63.7: que el dueño vea la cartelera en el televisor.
- SPEC-62 T-62.7: que el dueño oiga la simulación en Chrome o Edge (el navegador con que se
  probó no trae voz en español: el orden y las esperas se comprobaron con una voz simulada).
- SPEC-61 T-61.5 y T-61.6: vincular la cartelera liviana con `admin` y oír un llamado, y abrir
  `DOMINIO/tv` en un Samsung o LG real. Si el Backend está caído al abrir, esa versión muestra
  «Internal Server Error» y no reintenta sola.
- SPEC-60 T-60.8: compilar con el workflow (antes, los 4 secretos de la firma con la misma llave) y
  probar en un televisor real.
- SPEC-58 T-58.7: prueba final contra el Backend real, con sesión (sus 5 pasos: Kubapp entra
  solo; repetirlo no crea ni mueve; un Excel con otros títulos se configura y luego entra solo;
  la admisionista ve solo el mensaje; llegada por nombre y citas sin documento). El 22-dic-2026
  el 3010 estaba apagado.
- El túnel ya no es requisito para probar (el dueño, 22-dic-2026): el Backend está en
  este equipo. Las pruebas pendientes "por el túnel" se hacen en local contra el 3010.
- El 3010 ya tiene la versión nueva del Backend (22-dic-2026: su fase 2, SPEC-44 y
  SPEC-45). SPEC-50 T-50.8 y SPEC-51: falta que el dueño pruebe en su base asignar una
  persona a una ventanilla y llamar. Comprobado allí solo con lecturas.
- SPEC-48 T-48.7: ya se puede hacer (el 3010 está en la fase 2): repetir la prueba, ver que el nombre no salga en ninguna URL de
  Citas, quitar el `GET` de respaldo (`lib/api/agenda-de-citas.ts`) y avisar al
  Backend.
- SPEC-45 T-45.5: que el dueño revise la vista del médico
  (`/muestra-consultorio`, `?vacio=1` sin nadie en consulta) y probarla con
  el PIN de un médico por el túnel.
- SPEC-41 T-41.3: que el dueño vea en el televisor (APK) y en el PC la
  vinculación nueva y la carga al vincular.
- SPEC-27 T-27.4: que el dueño revise Ajustes por secciones (índice →
  Sala de espera con Cartelera / Sonido y voz / Televisores, Agenda, Sistema).
- SPEC-24 T-24.4: que el dueño revise el diseño nuevo en el televisor. D-1
  ("Módulos personalizables" en la sala) y D-2 (vista previa del fondo en
  Ajustes, aún a pantalla completa).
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
- Despliegue: correr `docs/vps-demo-cliqcut.md` en la VPS (SPEC-80 T-80.4).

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
`backend/configuracion.ts`
  (`/settings`), voz de la pantalla (`/screens/voice/:id`), logo (`/brand`,
  SPEC-29), catálogos (`lib/api/catalogos-del-backend.ts`). Lista al día:
  `docs/arquitectura/rutas-del-monolito.md`. Sin equivalente: estadísticas, historial, histórico,
  simulación, ocupación/actividad de consultorios, pantallas de
  demostración y la ventanilla del operador (pendientes, llamar, repetir).
- T-03.1 Contrato contra el Backend real (Swagger en `<TURNOS_API_URL>/api/docs`).
  Hecho: login `{ username, password }`, roles ADMIN/OPERATOR, renovación con
  `check-status`, cabecera `ngrok-skip-browser-warning`, respaldo de
  `/api/version` (`lib/backend/rutas-pendientes.ts`).
  Pendiente: `/api/auth/check-status|sections|password` chocan con Auth.js
  en el navegador; claves de `sections` contra el menú; resto de rutas del
  monolito (aún no existen en el Backend).

### Completadas
- 10-dic-2026 · SPEC-34 T-34.1…T-34.6 Salas con sus televisores y diseño de cada pantalla (`/rooms`, `/tv` en cuadrícula 12×12).
- 10-dic-2026 · SPEC-33 T-33.1…T-33.3 Estadísticas (`/statistics`) en "Informes y registros".
- 10-dic-2026 · SPEC-32 T-32.1…T-32.4 Entregar turno (`/walk-in-tickets`) y Ventanilla (`/counter`) en Atención.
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

- 26-dic-2026 — SPEC-80 T-80.5 (pedido del dueño): la primera VPS es `demo.cliqcut.com`, donde ya vive CliqCut. Guía en
  `docs/vps-demo-cliqcut.md` (puertos 3100 y 3010, Node 24, PM2), que se instala con `deploy/instalar.sh` del Backend. **Ahí ya corre el turnero de
  un solo cliente con el nombre `turnos` (nginx y PM2), además de Grafana y CliqCut: no se tocan.** Por eso todo lo de
  Turnetix se llama `turnetix…`; se quitaron los servicios de systemd. La cookie
  de la sesión pasa a llamarse `turnetix.session-token`: con el nombre de Auth.js chocaba con la que CliqCut comparte con
  sus subdominios. Al actualizar, todos entran una vez más. En el Backend, `deploy/superadmin.sh` pone las credenciales del
  superadministrador. 1557 pruebas, build e ingreso real con las dos cookies. Falta correrla en la VPS.

- 26-dic-2026 — SPEC-80 (pedido del dueño, con captura), con la SPEC-66 del Backend: la publicidad en los televisores no
  se cobra ni sale en los planes, el cotizador, las fichas, «Mi plan» o el PDF. Guía nueva para la VPS en
  `docs/despliegue.md`, con los dos proyectos, la base, las voces, HTTPS y copias. **El Backend nuevo exige correr su
  `scripts/sql/spec66-…` antes de arrancar.** 1555 pruebas, build y una instalación de ensayo en modo producción.

- 26-dic-2026 — SPEC-79 (pedido del dueño, con capturas), con la SPEC-65 del Backend. **«Nuevo cliente» en tres pasos**
  (institución y dueño, plan y sedes, pago), con lo que trae el plan y la cuenta siempre a la derecha. **v4, corregida por
  el dueño:** el dueño de la institución no administra nada: tiene su cuenta (rol `DUENO`) y solo ve «Mi plan». Todo
  cliente tiene una sede principal, incluida en el plan con sus televisores (3 en Esencial) y con su administrador. Las
  demás son opcionales: cada una es un paquete de $250.000 con 2 televisores (Esencial), y la administra la misma persona
  de la principal u otra. Solo suman los televisores de más. **Fuera la puesta en marcha.** Quien administra
  varias sedes entra a «Inicio», con «Tus sedes» en el menú; toca una, trabaja en ella y vuelve con «‹ Todas las
  sedes», sin entrar otra vez. **El Backend nuevo exige correr su `scripts/sql/spec65-…` antes de arrancar.** 1555
  pruebas, build, navegador (1366 y 390) y la API en una copia de la base. Las dos se publican juntas.

- 26-dic-2026 — SPEC-78 (pedido del dueño, con captura): al crear un cliente se le puede dar un periodo gratuito
  (15 días, 1 mes u otra fecha), con un interruptor apagado de fábrica; se cambia después en «Cambiar el plan»,
  mientras no haya pagos. La institución lo ve en una franja de Turnos en curso y Mis sedes, en el menú y en «Mi
  plan». Necesita la SPEC-64 del Backend. 1539 pruebas, build y navegador (1366 y 390), en una copia de la base.

- 26-dic-2026 — SPEC-77 (pedido del dueño, con captura): la pantalla Ventanillas abre en `/admin/ventanillas` y no en
  `/admin/admisiones`. De paso, cada dirección dice lo que abre: `/admin/consultorios`, `/operador/admision`,
  `/operador/atencion`, `/operador/llegada` y `/operador/turnos-por-servicio`; las de antes llevan a la nueva. El
  administrador tiene «Admisión» en su menú, después de «Operación». No pide nada al Backend, que se subió a GitHub
  con sus SPEC-61 a 63. 1536 pruebas, build y navegador (1366, 768 y 390) con cada rol, en una copia de la base.

- 26-dic-2026 — SPEC-75 (pedido del dueño, con captura): en Ventanillas, «Agregar función» deja de ser un texto suelto
  y pasa a botón, del alto de los chips. Con funciones ya puestas, queda un «+» al lado para agregar o quitar.
  No pide nada al Backend. Pruebas, build y navegador (1366 y 390).

- 26-dic-2026 — SPEC-76 v2 (pedido del dueño): el portero confirma antes de registrar. Tocar la ventanilla ya no manda
  a la persona: sale un tercer paso con quién es y a dónde va, cada dato con «Cambiar», y solo «Confirmar» registra.
  En el celular y la tableta los botones quedan pegados abajo. Un doble toque no registra ni repite. En la tableta, la
  barra de arriba ya no corta el nombre de la institución. No pide nada al Backend. Pruebas, build y navegador (375 a
  1366) con datos de muestra.

- 26-dic-2026 — SPEC-02 T-02.5 (pedido del dueño, con captura): al quitarle permisos a la admisionista, el menú
  seguía mostrando «Agenda de citas» hasta que volvía a entrar. Ahora cada pantalla lee los permisos del momento
  (`sesionAlDia`) y la que ya estaba abierta se actualiza al volver a ella o cuando el Backend niega algo. Las
  páginas nuevas que decidan con `rol` o `secciones` usan `sesionAlDia()`, no `auth()`. No pide nada al Backend.
  De paso (T-02.6), la sesión ya no se vence mientras se trabaja: las 3 h (6 h el administrador) se cuentan desde
  el último toque, como decía la regla. 1533 pruebas, build y navegador, en una copia de la base.

- 25-dic-2026 — SPEC-76 (pedido del dueño, con captura): Admisión va en dos pasos. En el primero, nombre y
  apellido; en el segundo, una tarjeta por sala con su piso y sus ventanillas, con lo que hace cada una, y
  tocarla registra. Con una sola ventanilla posible no hay segundo paso. No pide nada al Backend. Pruebas, build
  y navegador (1600 y 390) con datos de muestra.

- 25-dic-2026 — SPEC-75 (pedido del dueño, con capturas), con la SPEC-63 del Backend. **Salas como chips:** la sala
  es un chip pequeño con su nombre; se arrastra sobre un televisor (o se marca) y pasa a la esquina de su tarjeta,
  en morado. Tocarlo la edita o la elimina; «Nueva sala» va arriba, junto a los tres puntos del piso. Las salas ya
  no se ordenan arrastrándolas. **Funciones de las ventanillas:** el administrador las crea en Ventanillas y las
  marca en cada una. **El portero elige la ventanilla**, por piso y sala, viendo qué hace cada una y cuántos
  esperan; cada ventanilla tiene su fila, llama solo a los suyos y el televisor dice cuál es. **El Backend nuevo
  exige correr su `scripts/sql/spec63-…` antes de arrancar.** 1529 pruebas, build, navegador (1366 y 390) y la API
  en una copia de la base.

- 25-dic-2026 — SPEC-74 (pedido del dueño), con la SPEC-62 del Backend: **piso → sala de espera → consultorios y
  ventanillas**. «Televisores» pasa a «Salas y televisores», con una tarjeta grande por piso: arriba sus salas y
  abajo sus televisores. El piso se elige siempre en una lista (1, 2 y 3; al usarlos salen más), nunca se escribe.
  Consultorio y ventanilla piden su sala, y dicen en qué televisor se verán; cada televisor marca una o varias
  salas de su piso. Una sola ventana de «Nueva sala de espera» en todo el sistema. El portero ve las salas por
  piso; comprobante, usuarios y reportes dicen piso y sala, y los reportes se filtran por ellos. Los televisores
  que había muestran lo mismo. **El Backend nuevo exige correr su `scripts/sql/spec62-…` antes de arrancar.**
  1523 pruebas, build, navegador (1366 y 390) y la API en una copia de la base.

- 25-dic-2026 — SPEC-73 (pedido del dueño, con capturas), con la SPEC-61 del Backend: **cada televisor tiene una
  sola lista** con los consultorios y las ventanillas que muestra, marcados uno por uno o con «Marcar todos».
  Desaparecen «Consultorios de esta sala» y «Los de su sala»; cada televisor dice en su
  tarjeta cuántos muestra. Al crear un consultorio o una ventanilla se puede elegir en qué televisor sale, sin obligar; al
  editarlo se ve dónde sale. El aviso «Sin televisor» incluye las ventanillas. Los televisores que había
  muestran lo mismo que antes. **El Backend nuevo exige correr su `scripts/sql/spec61-…` antes de arrancar.**
  1519 pruebas, build, navegador (1366 y 390) y la API en una copia de la base.

- 25-dic-2026 — SPEC-50 v2 (pedido del dueño, con capturas): lo que muestra un televisor ya no queda
  bloqueado. En «Qué muestra», consultorios y ventanillas se encienden y se apagan cuando se quiera; solo no
  se guarda con las dos cosas apagadas, y «Copiar de otro televisor» copia todo. Necesita la SPEC-44 v2 del
  Backend (el 3010 ya la tiene); con uno anterior, agregar lo que faltaba da su mensaje de error. 1515
  pruebas, build, navegador y la API en una copia de la base.

- 25-dic-2026 — SPEC-59 T-59.9 (pedido del dueño, con capturas): en Ajustes, Sala de espera es una sola
  fila, porque las tres vistas ya van como pestañas adentro; y Cartelera queda con Fondo y Logo, sin
  «Datos del turno» ni «Abreviaturas». Lo guardado se conserva. El panel de una pestaña ya no se rodea con
  un marco negro. «Subir logo» estaba apagado porque al Backend de este equipo le faltan las llaves de
  Cloudinary (SPEC-29). No pide nada al Backend. 1516 pruebas, build y navegador.

- 25-dic-2026 — SPEC-72 (pedido del dueño, con captura), con la SPEC-60 del Backend. **Tickets:** el nombre de
  la institución se lee completo, con su sede, el rol de quien escribe y la hora abajo. **Alta de una
  institución en dos pasos** (institución y cuenta, plan), también desde Usuarios; un dato repetido devuelve a
  su paso sin perder nada. **«Mi plan»:** la institución ve su plan en el menú apenas entra y, al tocarlo, lo
  que incluye, su vigencia y lo que usa cada sede; nunca precios. Regla del dueño para todo lo que se
  construya: moderno, fácil y en 2 o 3 pasos como máximo, con los nombres completos. Probado con cada rol en
  una copia de la base. 1531 pruebas, build y navegador.

- 25-dic-2026 — SPEC-71 y SPEC-70 T-70.6 (pedidos del dueño), con las SPEC-59 y 58 v2 del Backend. **Fuera de
  servicio el soporte se ve cerrado**, con el motivo y el día en que se vuelve; no entran tickets ni mensajes,
  salvo los de prioridad o si el dueño enciende «Recibir tickets fuera de servicio». **El chat en vivo:**
  «Escribiendo…», «En línea» y un saludo automático según la hora, en los dos sentidos. De paso, los avisos
  flotantes de toda la aplicación ya no salen cortados en celulares angostos. Probado con cada rol en una
  copia de la base. 1527 pruebas, build y navegador.

- 25-dic-2026 — SPEC-70 (pedido del dueño), con la SPEC-58 del Backend: en Soporte, el botón «Horario»
  deja fijar a qué horas se atiende cada día, los festivos y los días especiales (cerrado u otras horas,
  con un motivo que ven las instituciones). Rige al guardar. Los avisos de tickets nuevos ya no se pierden
  por un fallo pasajero, esperan una semana con el equipo apagado y suenan a toda hora, salvo que el dueño
  lo apague. Probado con un Chrome real: el aviso sale en menos de un segundo. Con el
  Backend apagado se dice que puede estar reiniciándose, no «error inesperado». 1525 pruebas, build y
  navegador.

- 25-dic-2026 — SPEC-69 (pedido del dueño: «auditar todo el proyecto»), con la SPEC-57 del Backend.
  Atacado en copias de la base: 243 rutas con 10 identidades, cruces entre negocios, 14 493 entradas
  raras, archivos trucados y avalanchas. **Seguridad:** el Backend ya sabe de qué red viene cada
  ingreso (antes, los fallos de uno frenaban a todos los hospitales), cada ruta tiene su tamaño
  máximo y los archivos solo se reciben con sesión, las integraciones pasan por el dominio y nginx
  está al día. **Pantallas:** recorridas con cada rol; corregidos la búsqueda de profesionales, los
  textos cortados en el celular, el televisor vertical y el ícono de la pestaña. **Velocidad:** las
  lecturas iguales y simultáneas salen una vez. Guía para la VPS en `docs/despliegue.md`. 1515
  pruebas, build y navegador.

- 24-dic-2026 — SPEC-66, 67 y 68 (pedido del dueño), con las SPEC-55 y 56 del Backend. **Soporte
  técnico** para todos los roles: ticket con fotos, videos y archivos que se borran al cerrarlo, en
  horario de lunes a viernes y con prioridad; avisa al dueño en la web y en el celular (Web Push).
  **Panel del dueño de Turnetix** en `/plataforma` (reemplaza «Negocios»): clientes con sus sedes,
  vencimientos, pagos, planes con sus precios (viven en la base, nunca en el código ni en la página
  pública), «Cotizar», PDF de los planes y todas las cuentas. **«Mis sedes»** para el dueño de una
  institución. La página del ingreso ya no puede poner la contraseña en la dirección (`method="post"`).
  Prueba de usabilidad por tareas en PC, tableta y celular; lo corregido está en cada spec. 1501
  pruebas, build y navegador.

- 24-dic-2026 — SPEC-65 (pedido del dueño, con capturas), con la SPEC-54 del Backend: a Turnetix se
  entra solo con cuentas de Turnetix (fuera «¿Cómo entra?» y la pestaña «Inicio de sesión»; SPEC-44
  retirada) y sin «Mi cuenta»: el administrador cambia lo suyo en Usuarios, con su contraseña actual.
  La ficha del usuario va en «Rol y cuenta», «Dónde atiende» (en una ventanilla, o solo consultorios y
  sin ventanilla) y «Permisos», numerados y con lo que deja hacer cada uno. El televisor pone un diente
  en odontología y un fonendoscopio en las demás consultas. 1474 pruebas, build y navegador.

- 23-dic-2026 — SPEC-64 T-64.5 (pedido del dueño): la velocidad de la voz va con su número, de 0,70 a
  1,50 de centésima en centésima (barra, «−», «+» y cada décima a un toque), en vez de «Lenta» o
  «Rápida». Mateo pasa a ser un narrador natural y las voces suenan limpias (SPEC-53 del Backend).
  1473 pruebas, build y navegador.

- 23-dic-2026 — SPEC-64 (pedido del dueño), con la SPEC-53 del Backend: Ajustes → Sonido y voz → Voz
  ofrece Sofía, Elena, Mateo y Andrés; al tocar una se oye. El servidor las genera él mismo, sin
  llaves ni internet (`npm run voz:instalar` en el Backend; guía en su `docs/VOZ-VPS.md`), y deja
  listo el audio de cada persona desde que llega: al llamarla sale en 12 a 21 ms. Sin voces en el
  servidor, siguen «Voz femenina» y «Voz masculina». 1473 pruebas, build y navegador.

- 23-dic-2026 — Frontend y Backend al día (pedido del dueño: «que todo cuadre»). Regla 11 nueva: se
  cambian los dos. En el Backend (su SPEC-52) quedaron hechos los tres pedidos que seguían sin
  aplicar: la cartelera liviana va del 1 al 10 con las mismas tarjetas (SPEC-63 T-63.6), el servicio
  llega completo (SPEC-24 T-24.11) y los mensajes dicen «sala» y «ventanilla» (SPEC-55). Además, las
  abreviaturas de programas y especialidades de Ajustes ya llegan al televisor: se guardaban, pero
  el Backend no las aplicaba. Las 207 rutas del Backend son las mismas que conoce el Frontend.

- 23-dic-2026 — SPEC-63 (captura del dueño): la cartelera va siempre por el número del consultorio
  (1, 2, 3, 5… y el 4 en su sitio), sea del servicio que sea; al final, los que no tienen número y
  las ventanillas. Segunda vuelta, con más capturas: tarjetas compactas en lista desde arriba (con 1,
  2 o 3 miden lo mismo), hasta 5 en una columna y desde 6 en dos (3 y 3), ninguna a todo lo ancho,
  y el nombre en una línea salvo que en dos gane mucho. La franja ya no corta el consultorio en un
  televisor vertical, y los botones de la Simulación van a la derecha y se van solos. Pide al Backend el mismo orden en la cartelera liviana
  (`docs/backend/prompt-orden-de-la-cartelera-liviana.md`). Pruebas, build y navegador.

- 23-dic-2026 — SPEC-62 (pedido del dueño): «Simulación» (`/admin/simulacion`), solo para los
  administradores de `TURNOS_USUARIOS_DE_PRUEBA`: la cartelera real con llamados inventados o con
  los consultorios y pacientes del negocio, a pantalla completa, con el ritmo, los consultorios y el
  sonido a elegir mientras corre. Usa la cola de voz de la sala: cuenta los anuncios que no alcanzó
  a decir y propone cada cuánto llamar. Motor puro en `lib/simulacion/`. Reemplaza a la «Simulación
  de carga» del monolito. De paso, un nombre largo escrito en minúsculas ya no se corta en el
  televisor (`distribucion-tarjetas.ts` lo medía sin las mayúsculas con que se pinta). No pide nada
  al Backend. 1465 pruebas, build y navegador (voz simulada).

- 23-dic-2026 — SPEC-60 T-60.1: llegaron `apk-turnetix-tv.patch` y `televisor.webmanifest` del dueño
  y quedaron aplicados tal cual: la app se abre sola al encender el televisor, avisa si la fecha
  está mal, pregunta la versión en `/api/screens/app-version` y lleva la marca Turnetix. Guía con
  la pregunta del arranque y los avisos nuevos. Sin compilar aquí (no hay JDK 17 ni SDK). No pide
  nada al Backend. 1449 pruebas y build.

- 23-dic-2026 — SPEC-61 (SPEC-51 del Backend): `/tv` es una sola dirección con dos carteleras.
  `proxy.ts` reenvía a `/api/tv`, la liviana del Backend, los navegadores de televisor y los
  anteriores a Chrome 111 (`lib/televisor/version-liviana.ts`; `?version=liviana|completa` la
  fuerza); la app sigue con la completa. El service worker no guarda la liviana (`X-Cartelera`).
  «Vincular televisor» dice las dos formas de abrirla. No pide nada más al Backend. 1449 pruebas,
  build, Backend real y simulado.

- 23-dic-2026 — SPEC-60 (encargo del dueño): televisores sin la app: `/tv` se instala como
  «Turnetix TV» y no como el panel (`public/televisor.webmanifest`), la pantalla no se apaga, el
  cursor se oculta a los 3 s y `proxy.ts` renueva la cookie del televisor una vez al día (marca
  `turnos_televisor_al_dia`). `deploy/publicar-apk.sh` anota la versión en el `.env` del Backend;
  el workflow pide siempre el dominio y numera desde 101 (`1.3.N`). Guía `docs/app-televisor.md`
  reescrita. Falta el parche de Android, que no llegó. Regla 12: siempre a `main`. No pide nada
  al Backend. 1427 pruebas, build y Chrome.

- 22-dic-2026 — SPEC-59 T-59.8 (pedido del dueño): Sonido y voz → Consultorios rediseñado: frases
  hechas de un toque o una propia con la ficha «su número»; por servicio y por consultorio, una
  lista que dice y reproduce lo que se anuncia, y el editor en el mismo sitio, con el anuncio de
  ese lugar al lado. «Mensaje» pasa a «Texto del anuncio», con términos claros. Lógica en
  `lib/voz/frase-del-consultorio.ts`. No pide nada al Backend. 1413 pruebas, build y navegador
  (voz simulada). En GitHub.

- 22-dic-2026 — SPEC-59 T-59.7 (pedido del dueño): Cartelera y Sonido y voz, interactivas. La
  vista previa muestra «Un turno» de cerca y resalta el dato que se agrega, se mueve o se
  señala; «Abreviaturas» solo sale si se muestran programas o especialidades. Cada cambio de
  sonido se reproduce solo en este equipo (`useReproductor`), con la campana y las palabras
  marcándose. Guía «¿Para qué sirve cada opción?» y términos nuevos. No pide nada al Backend.
  1408 pruebas, build y navegador (voz simulada). En GitHub.

- 22-dic-2026 — SPEC-59 (pedido del dueño): Ajustes → Sala de espera, pestañas Cartelera y
  Sonido y voz rediseñadas tras una prueba de usabilidad: cuatro apartados en fila, uno a la
  vez, y el resultado al lado (la cartelera real en pequeño, o la frase que se oye). De más de
  3 pantallas de alto a una. Se quitó lo que ya no cambiaba nada (apagar «Paciente» o «N.º»,
  títulos de columna); «Qué suena» es una sola pregunta en vez de tres interruptores; un solo
  guardado por pestaña. `Cartelera` acepta `enMiniatura`. No pide nada al Backend. 1404 pruebas,
  build y navegador. En GitHub.

- 22-dic-2026 — SPEC-58 (SPEC-49 del Backend): cargar el Excel de citas de cualquier sistema.
  Con un formato desconocido, el administrador dice qué es cada columna, ve cómo quedarían las
  citas y lo guarda; los guardados se eliminan en Ajustes → Agenda → Formatos de archivo. El
  resultado enlaza a la ficha de los médicos sin consultorio. Registro de llegada busca por
  documento o nombre, y una cita sin documento no deja la etiqueta vacía. Muestra en
  `/muestra-citas`. No pide nada al Backend. SPEC-57, corrección del dueño: la barra ocupa todo
  el ancho, y las pestañas, el consultorio y «En vivo» van en la página. 1391 pruebas y
  navegador. En GitHub.

- 22-dic-2026 — SPEC-57 (captura del dueño): la admisionista y el portero ya no tienen menú
  lateral. Una sola barra arriba, la misma del médico: marca, institución y, al final,
  el usuario y «Cerrar sesión»; las pantallas, como pestañas en la página («Más» si son muchas). Admisión en dos
  columnas y Atención más baja. `AppShell` elige el marco por rol (`sinMenuLateral`). No pide
  nada al Backend. 1378 pruebas y navegador. En GitHub.

- 22-dic-2026 — SPEC-56 y SPEC-24 T-24.11 (capturas del dueño): la ficha del usuario va en dos
  pasos, con la ventanilla y los consultorios en la misma vista (`DondeTrabaja.tsx`), y la
  ayuda de los roles se abre dentro de cada tarjeta sin tapar nada. En el televisor se retiró
  la columna «Servicio» («C. EXT.», «ODONT.»): la franja ya dice el lugar. Con ella salieron
  «Columna Servicio» de cada televisor y el ícono del servicio. 1377 pruebas y navegador. En
  GitHub.

- 22-dic-2026 — SPEC-24 T-24.10 (foto del dueño): cartelera compacta y nombres que siempre
  se leen. Misma letra en todas las tarjetas, nombre largo en dos líneas, dos columnas
  desde 6 turnos, uno o dos turnos al medio, y la franja con el lugar completo
  («Admisiones · Ventanilla 1»). Cálculo nuevo en `lib/turnos/distribucion-tarjetas.ts`;
  `planDeCartelera` queda sin uso. Visto de 1 a 12 en `/pantalla/muestra` (`n` = turnos a
  la vista). No pide nada al Backend. 1372 pruebas. En GitHub.

- 22-dic-2026 — SPEC-55: «Registrar persona» pasa a «Admisión» y la pantalla de llamar a
  «Atención», en dos pestañas y sin repetirlas en el menú lateral; fuera «Registrar a
  alguien aquí»; «¿A dónde va?» con dos filas, desplazamiento y un solo buscador por número
  de consultorio o médico. `public/sw.js` ya no entrega copias viejas de `/_next/static` con
  `next dev` («useNombreDelNegocio is not a function»). La pantalla del administrador «Admisiones»
  pasa a «Ventanillas» y el lugar se llama «sala»: admisión es registrar a la persona. En Usuarios, los
  roles van en tarjetas de una línea, con un ícono de ayuda que dice qué hace cada uno.
  1356 pruebas. En GitHub.

- 22-dic-2026 — SPEC-54: recorrido de cada flujo por rol y corrección de lo que no dejaba
  terminar, se contradecía o confundía: la admisionista registra la llegada de la cita al
  enviar al médico, «Nueva cita» ofrece a todos los médicos, «Primeros pasos» para un
  negocio nuevo, una sola forma de decir la hora (`horaEn12`, `aLaHora`) y una sola palabra
  por cosa. Contrato: SPEC-48 del Backend. 1350 pruebas y navegador. En GitHub.

- 22-dic-2026 — SPEC-53: el portero toca a qué admisión va (solo las suyas), la ventanilla
  de la admisionista se define en Usuarios (fija o la elige en cada ingreso) y el login
  ya no entra en un círculo con una sesión que el Backend rechazó.
- 22-dic-2026 — SPEC-52: la sala de un consultorio se cambia solo en Televisores y el
  servicio Admisiones solo en Admisiones; la voz avisa si el sonido está apagado; el
  televisor de publicidad no ofrece voz, el de admisiones no ofrece la columna Servicio y
  el de consultorios solo pone excepciones a los que muestra. Contrato: SPEC-46 del
  Backend. Borradas, con el sí del dueño, las pantallas viejas sin menú `/operador`,
  `/admin/historico` y `/operador/historico`. 1332 pruebas y navegador. En GitHub.

- 22-dic-2026 — SPEC-51: el televisor muestra el nombre real del negocio (`name` de
  `/screens/brand`, en vivo con `brand.changed`) en vez del hospital escrito en el
  código; «Turnos en curso» lee `/tickets/today` y no necesita Reportes. Contrato:
  SPEC-45 del Backend. 1333 pruebas y prueba en el navegador. En GitHub.

- 22-dic-2026 — SPEC-49 T-49.10: segunda comparación con el Backend (fase 2 y
  SPEC-44). La lista de usuarios se cortaba en 50: `lib/api/usuarios-del-backend.ts`
  los pide todos (Usuarios y Admisiones). Repuesto `.env.example`; la dirección de
  fábrica del Backend es el puerto 3010. Borrado el código de «Unificar
  consultorios» y «Red del hospital»: el dueño las descartó. 1332 pruebas y jornada completa en vivo.
  En GitHub.

- 22-dic-2026 — SPEC-50: nueva pantalla Admisiones (`/admin/admisiones`): módulos,
  ventanillas y quién atiende cada una; la admisionista entra directo a la suya.
  Las fotos y los videos se suben solo en el televisor. Se quitó «Entregar turno».
  Al vincular un televisor se elige qué muestra y lo que falta queda bloqueado. Las
  ventanillas salieron de Televisores y Consultorios. Contrato: SPEC-44 del Backend.
  1340 pruebas y prueba en el navegador (detalle en la spec).

- 21-dic-2026 — SPEC-49: el Frontend usa todo lo que tiene el Backend. Citas
  (agendar, cancelar, cambiar profesional), Mi cuenta, Turnos en curso y «Hoy» de
  Servicios y Consultorios llamaban rutas del monolito que daban 404: ya van a las
  del Backend. Nuevo: «Cambiar fecha u hora» de una cita, y Negocios
  (`/plataforma/negocios`) con el rol `PLATAFORMA` del super administrador. Se
  tradujeron nueve llaves de sección (editar a una admisionista le quitaba
  pantallas) y el nombre del negocio sale de la sesión. Salieron de la vista
  «Unificar consultorios» y «Red del hospital» (sin Backend).
  `tests/rutas-del-backend.test.mjs` falla si el código pide una ruta que el
  Backend no tiene. Probado en el navegador contra la fase 2 (detalle en la spec).
  1341 pruebas; la de velocidad de `tiempo-calendario` falla en este equipo con la
  suite en paralelo (pasa con `npm test -- --test-concurrency=2`).

- 21-dic-2026 — SPEC-48 T-48.8 (SPEC-42 del Backend, fase 2): el Frontend sirve con
  las dos fases. La agenda de Citas va por `POST …/schedule/search` y
  `…/:professionalId/search` (el nombre buscado ya no va en la URL); si la ruta no
  existe, usa el `GET` de antes (`lib/api/agenda-de-citas.ts`; `pedir` acepta
  `soloLee`). Ajustes nunca manda `code` ni `number`: donde estaban queda el
  paciente. Se quitó `lib/conservar-ocultos.ts`. El túnel sigue en la fase 1
  (comprobado: 404 «Cannot POST…»). Citas y Ajustes sin ver a la vista (piden
  `admin`). `verify` en verde (1332).

- 21-dic-2026 — SPEC-07 T-07.15 (SPEC-43 del Backend): «Nombre en la pantalla» del
  consultorio (`screenName` → `Modulo.nombreEnPantalla`). Manda sobre el número en
  lo que ve y oye el paciente; el personal sigue con `name`. Avisa si dos se verían
  iguales, crea en un solo `POST` y no sale en ventanillas de admisión. El
  televisor ya no saca el número del nombre cuando `officeNumber` es `null`. No
  pide nada nuevo al Backend. Visto en `/muestra-consultorios` (1024 y 375):
  errores, quitar el nombre y crear. `verify` en verde (1331).

- 21-dic-2026 — SPEC-48 (SPEC-42 del Backend, fase 1): sin códigos, números de
  turno ni prefijos; siempre el nombre. El turno se reconoce por `ticketId`
  (`CasillaPantalla.turnoId`) y sin nombre se dice «Sin nombre» (ventanilla) o
  «Paciente» (voz, TV). Entregar turno pide nombre y apellido, avisa si ya está
  en la fila y deja «Registrar otra vez». La cartelera pone siempre el nombre,
  aunque la columna Paciente esté apagada. Ajustes ya no ofrece `code` /
  `number`, pero los devuelve al guardar (`lib/conservar-ocultos.ts`). El nombre
  no se guarda en el equipo. Reportes sin filtro ni columna Código. Se quitaron
  `lib/api/diseno-sala.ts` y `lib/turnos/prefijo-del-servicio.ts` (sin uso).
  Turnos por servicio: nombres largos legibles a 1024 px. Visto en las muestras
  (`/muestra-ventanilla`, `?parte=entregar`, `/pantalla/muestra`,
  `/muestra-servicios`, `/muestra-consultorio`, `/muestra-admisiones`).
  `verify` en verde (1324).

- 21-dic-2026 — SPEC-47 (SPEC-41 del Backend): ventanillas de admisiones y
  envío al consultorio. La admisionista toca el médico y la persona pasa a su
  fila; «Cambiar destino», «Atendidos hace poco» y «Registrar y enviar»
  (`components/admisiones/`: `DestinosParaEnviar`, `useEnvioAlConsultorio`,
  `AtendidosHacePoco`). Portero con el módulo sugerido (sin `roomId` si no lo
  toca). Usuarios: paso «Consultorios» (`referralOfficeIds`). Televisor: «Qué
  muestra» con dos interruptores (`showAdmissions`, `show: none`). Consultorio:
  sección «Enviadas por admisiones». «Puesto» de admisión pasa a «Ventanilla» y
  la pantalla `/operador/ventanilla` a «Turnos por servicio» (en el código
  siguen `puesto` y `ventanilla`). Sin «Turno N» en lo nuevo, por la decisión
  de quitar los códigos. No pide nada nuevo al Backend. Visto en las muestras
  (1366 y 375). `verify` en verde (1319).

- 21-dic-2026 — SPEC-07 T-07.14 (pedido del dueño): ventana del consultorio
  rediseñada (`ModalDelConsultorio.tsx`): el número es opcional y una franja de
  muestra enseña en vivo lo que ve el paciente («CONSULTA EXTERNA 2» u
  «Obstetricia»). Antes decía «Consultorio 2», que no es lo que pinta el
  televisor. El aviso de «sin número» ya no lo trata como error. «Hoy en este
  consultorio» no sale con el Backend real: `/api/turnos/modulos/ocupacion` no
  existe allá (T-03.2). Visto en `/muestra-consultorios` (1024 y 375).
  `verify` en verde (1313).

- 21-dic-2026 — SPEC-07 T-07.13 (pedido del dueño): botones de todas las
  ventanas con términos claros. Ya no hay «Listo» ni «Entendido»: al editar un
  servicio o un profesional siempre dice «Guardar cambios» (sin cambios, cierra
  sin llamar al Backend); las que solo informan, «Cerrar»; las confirmaciones
  dicen la acción. Tildes puestas en los textos visibles de `app/admin`,
  `app/operador` y `components`. Visto en `/muestra-servicios` y
  `/muestra-profesionales`; las demás ventanas, sin ver. `verify` en verde (1312).

- 21-dic-2026 — SPEC-07 T-07.12 (pedido del dueño): en la ventana del servicio
  las pestañas van a todo el ancho (`Pestanas anchoCompleto`) y salen al elegir
  «Consultorio», sin esperar a guardar. El botón es «Guardar cambios» o «Crear
  servicio» (sin «Siguiente») y la ventana sigue abierta para agregar programas;
  antes de guardar, las otras pestañas lo explican. La ayuda dice
  qué es el prefijo. Visto en `/muestra-servicios` (1024 y 375): crear, pasar
  a ventanilla y volver a consultorio. `verify` en verde (1312).

- 21-dic-2026 — SPEC-07 T-07.11 (pedido del dueño): en la ficha del
  profesional, Programas y Especialidades van en dos tarjetas lado a lado con
  su cuenta y una fila por opción (`CasillasDelCatalogo`), con buscador desde
  8. Visto en `/muestra-profesionales` (760 y 375). `verify` en verde (1312).

- 21-dic-2026 — SPEC-07 T-07.10 (pedido del dueño): Profesionales. La ficha
  queda en 3 pasos (`FichaDelProfesional.tsx`): Datos, Consultorio y jornada,
  Programas y especialidades (a la vista); «Guardar» desde cualquier paso y el
  nuevo sigue en el tercero al crearse. En una sola pantalla el dueño la
  descartó por pesada.
  Lista con filtros en un renglón, programas bajo el servicio, «Habitual» solo
  si difiere de hoy y «Horario» solo si llega. `components/ui/SeccionPlegable`
  queda sin uso. Visto en `/muestra-profesionales` (1440 y 375), con guardar,
  crear y el 409 del consultorio. `verify` en verde (1312).

- 21-dic-2026 — SPEC-07 T-07.9 (pedido del dueño): ventana del servicio sin
  pasos. Arriba «¿Cómo atiende este servicio?» (Ventanilla / Consultorio);
  la ventanilla va en una sola pantalla, sin programas ni especialidades (si
  tenía, avisa con «Ver y quitar»); el consultorio, en pestañas Datos /
  Programas / Especialidades y «Crear y continuar». Prefijo propuesto con el
  nombre y aviso de repetido (`lib/turnos/prefijo-del-servicio.ts`, 5 pruebas).
  Eliminar al final de Datos. El Backend de prueba usa ya los `queueMode` del
  contrato. Visto en `/muestra-servicios` (1024 y 375). Ojo: borrar o
  renombrar un `.tsx` con `next dev` abierto deja Tailwind en error 500
  (`ENOENT ... globals.css`) y reiniciar NO lo quita: Turbopack guarda el
  error en `.next/dev/cache`. Se arregla con un cambio real en
  `app/globals.css` (agregar una línea y quitarla) o, con el servidor
  cerrado, borrando `.next/dev`. `verify` en verde (1312).

- 19-dic-2026 — SPEC-45 T-45.10: vuelve «Volver a llamar» tras «No se
  presentó» y «Atendido» mientras el Backend lo permita (`recoverable`;
  `POST /doctor/tickets/:id/recall`); vencido, la fila dice hasta qué hora
  (`recallEndedAt`). SPEC-24 T-24.9: título «Turnos en atención» y tarjetas
  con medidas en `style` (salía diminuto con un `next dev` viejo). Visto en
  `/muestra-consultorio` y `/pantalla/muestra`. `verify` en verde (1307).

- 19-dic-2026 — SPEC-24 T-24.8 (tercera imagen del dueño): la cartelera
  (`/tv` y `/pantalla`) pinta cada turno como tarjeta: franja azul con
  «Consultorio N», nombre del paciente grande y centrado, y las demás
  columnas en una línea debajo; admisión con «Admisiones» y el puesto.
  `FilaCartelera` reescrita (sin la reja de columnas); las tarjetas llenan
  su columna. Título «Turnos en atención» centrado con líneas. Visto en
  `/pantalla/muestra` a 1920×1080. `verify` en verde (1307).

- 18-dic-2026 — SPEC-45 T-45.8/T-45.9 (imagen del dueño): «Paciente en
  atención» con franja azul clara (documento, turno, consulta, «En
  consulta», hora de la cita y de llegada), cuatro botones de una línea
  («Marcar como atendido»), tabla de «Pacientes de hoy» con filas por línea.
  Tras «No se presentó» o «Atendido» ya no sale «Volver a llamar» ni el
  plazo (`panelDeLaFila`); queda solo en «Por confirmar». Visto en
  `/muestra-consultorio` (1600 y 390); el `next dev` del 3000 (otro chat)
  da un aviso de hidratación porque su servidor sirve el HTML viejo.
  `verify` en verde (1307).

- 18-dic-2026 — SPEC-46 (SPEC-40 del Backend): «Traer la agenda» con
  adaptadores. Arriba «¿Qué sistema usa el negocio?» (Salud Plus / Otro
  sistema; sin conector, ninguna marcada y sin formulario). Salud Plus
  (`FormularioDeSaludPlus`): conexión, ambiente (sin `local`), Client ID,
  secreto «•••••• guardado» con «Cambiar» (solo vale si el conector guardado
  ya es de Salud Plus: pasarse de sistema lo pide), institución opcional y el
  calendario (ahora `BloqueDelCalendario`, común). Probar: «Muestra de la
  primera página», citas esperando al paciente, sin enlazar y `paciente` como
  «Paciente». Médicos sin enlazar: aviso «N médicos… (M citas sin cargar)» y
  `VentanaDeEnlaces` (selector de médicos activos, «Quitar enlace»,
  «Sincronizar ahora» tras enlazar) contra
  `PUT /api/integration-connector/professional-links`. Contrato con
  `adapter`, `saludplus`, `professionalLinks`, `unlinked`, `pendingPatient`
  (`auth`/`request`/`mapping` pueden ser `null`). 5 pruebas nuevas. Visto en
  `/muestra-integraciones?parte=agenda&conector=saludplus` (enlazar, guardar
  sin secreto, Probar con `inventado` y con datos buenos). `verify` en verde
  (1307).

- 13-dic-2026 — SPEC-45 T-45.7: se quitó el calendario de «Pacientes de
  hoy» (el médico solo llama a los del día); `useEscritorio` ya no recibe
  fecha. `verify` en verde.

- 13-dic-2026 — SPEC-45 T-45.6 (imagen del dueño): «Paciente en atención
  como tarjeta grande con «Consultorio libre» / «En consulta» y cuatro
  botones grandes debajo (Llamar siguiente paciente, Atendido, Repetir
  llamado, No se presentó). SPEC-34: el TV seguía con franjas borrosas
  porque guardaba la hoja de estilos vieja; MedioCompleto pasa a estilo
  en línea (ESTILO_DEL_MEDIO, object-fit: cover) y se borró
  medio-completo.module.css. Visto en build temporal. erify en verde.

- 13-dic-2026 — SPEC-34 T-34.10 (pedido del dueño, con foto del TV): los
  videos e imágenes del televisor LLENAN el 100 % de su sección
  (`object-fit: cover` centrado en `medio-completo.module.css`); se pierde
  un poco por los bordes si la forma no coincide. Se quitó el relleno
  borroso de T-34.8 (`MedioCompleto` ya no recibe `relleno`). Sin verlo a
  la vista (el panel no carga el `next dev` de otro chat). `verify` en verde.

- 13-dic-2026 — SPEC-45: vista del médico (`/consultorio`) con el diseño de
  la imagen del dueño. Cabecera (Turnetix, logo y nombre del negocio de
  `GET /doctor/session`, «En vivo»/«Reconectando…», consultorio, iniciales
  y servicio, Salir); «Paciente en atención» con documento, turno, franja
  (hora de la cita, de llegada, consulta, veces llamado) y botones grandes
  «Repetir llamado» (R), «No se presentó» (N), «Terminar consulta» (A) y
  «Terminar y llamar al siguiente» (S: `attended` y luego `next`, sin dejar
  «Por confirmar»); sin nadie, «Llamar a {nombre}». «Pacientes de hoy»:
  pestañas En espera / Atendidos (con «N por confirmar») / Aún no llegan,
  buscador (nombre, documento, turno), tabla con «Sigue», «Espera 12 min»,
  Llamar, «Sí entró»/«No vino», Volver a llamar; otro día solo se mira.
  Edad y observación de la imagen no las da el Backend: no se muestran.
  Lógica pura `lib/consultorio/vista-del-medico.ts` (8 pruebas). Muestra en
  `/muestra-consultorio`. El panel del navegador no carga los archivos del
  `next dev` de otro chat: se vio con un build temporal en `next start`
  (1366 × 900 y 375). `verify` en verde (1302).

- 13-dic-2026 — SPEC-34 T-34.8 (pedido del Backend, solo Frontend): videos
  e imágenes del televisor COMPLETOS, nunca recortados. `MedioCompleto`
  (`app/pantalla/MedioCompleto.tsx` + `medio-completo.module.css`):
  `object-fit: contain` y detrás la misma imagen o el poster, borroso. En
  Video, cada imagen del slide, el fondo de la galería en el panel (sin
  encuadre ni rótulo encima; la foto de fábrica sigue recortada) y las
  vistas previas (miniatura del televisor, fondo en Ajustes). Ojo:
  `globals.css` apaga `filter` dentro de botones; el relleno lo fuerza.
  Visto en `/muestra-televisores` («Ver en pantalla completa»: imagen entera
  con relleno). `verify` en verde.

- 13-dic-2026 — SPEC-44 (SPEC-33 del Backend): entrar con el usuario del
  sistema del negocio. Login: el 503 con `message` se muestra tal cual
  (`lib/auth.ts` lo pasa en el `code` de Auth.js con el prefijo
  `sistema_del_negocio:`; `ingresar` en `lib/auth-ingreso.ts` lo lee); la
  sesión guarda `entraCon` (`authSource`). Mi cuenta: con EXTERNAL, «Tu
  contraseña se cambia en {sistema}» en vez del formulario. Integraciones:
  pestaña «Inicio de sesión» (`?parte=inicio`, `PanelDeInicioDeSesion`)
  contra `/api/identity-provider`: Sistema, Petición (cuerpo con botones
  `{{username}}`/`{{password}}`, cabeceras fijas y secretas «Guardada ✓»),
  Cómo saber que entró, Opcional; 400 `{ field }` junto al campo; Probar a
  la derecha prueba lo guardado (`{ username, password }` según el Swagger),
  apagado con cambios sin guardar, borra la contraseña. Usuarios: «¿Cómo
  entra?» (opción de afuera apagada con enlace si `provider: null`), «Usuario
  en {sistema}», contraseña obligatoria al volver a LOCAL, aviso de sesiones
  cerradas y «Entra con {sistema}» en la lista. Lógica pura
  `lib/integraciones/inicio-de-sesion.ts` y `lib/usuarios/backend.ts`
  (8 pruebas + 3 del login). Visto en `/muestra-integraciones?parte=inicio`
  (`?inicio=ninguno` sin configurar; usuario `caido` o contraseña distinta
  de `buena` en Probar). Usuarios y Mi cuenta sin ver (piden `admin`).

- 13-dic-2026 — Cartelera (`/pantalla`, `/tv`): los mandos van al final de
  la cabecera, tras la hora y un separador. Con el sonido activo no hay
  botón; en silencio, la pastilla «Sala en silencio» lo vuelve a activar.
  En pantalla completa el botón se va y queda una X tenue para salir.
  Visto en `/pantalla/muestra`. `verify` en verde.

- 13-dic-2026 — SPEC-43: textos del panel más claros (pedido del dueño):
  «aparato» pasa a «dispositivo» en todo lo visible (Dispositivos (N/3),
  Agregar dispositivo, Nombre del dispositivo), sin `/tv` ni «Pared norte»
  (ayuda: «abre la app Turnetix TV o la página de vinculación»; ejemplo «TV
  de la entrada»), «Anunciar en voz alta», «Navegador o app», «Versión de la
  app». Los 400 del Backend con «aparato» se reescriben con el término del
  panel (`errorDelVinculo`). `verify` en verde.

- 13-dic-2026 — SPEC-43 (SPEC-38 del Backend): el televisor muestra
  consultorios y tiene hasta 3 aparatos. Contrato: `show` `room|offices|all`
  con `officeIds` (sin `showAll`/`coverage`), `devices` y `connectedDevices`,
  `rooms[].offices`, `PUT /rooms/:id/offices`, `POST /screens/:id/pair`
  agrega, `PATCH|DELETE /screen-devices/:id`, `uncovered-offices`, `roomId`
  del consultorio. Traducción pura en `salas-del-backend.ts` y
  `vinculacion.ts` (pruebas al día). Salas: «Consultorios de esta sala» con
  × y «Agregar consultorios» (`SelectorDeConsultorios`, «Se moverá a esta
  sala»). Editor: «Qué muestra» en 3 tarjetas; «Vinculación» pasa a
  «Aparatos (N/3)» (`AparatosDelTelevisor`: nombre en la fila, Con voz,
  Desvincular, + Agregar aparato con nombre opcional) y «Desvincular todos»
  en «Más». Tarjeta «2 aparatos · 1 conectado». Aviso de consultorios sin
  televisor (`AvisoDeConsultoriosSinTelevisor`, se borró el de médicos y
  `CasillasDeCobertura`). Consultorios: campo «Sala» (no en puestos).
  `/televisores/vincular`: «Agregar aparato». Muestra sin Backend al día
  (`VERSION_DE_LOS_DATOS` 3). Visto en `/muestra-televisores`: 3/3 con el
  botón apagado, 400 de nombre repetido junto al campo, «Elegir
  consultorios» sin marcar no guarda, mover un consultorio de otra sala.
  `verify` en verde (1283).

- 13-dic-2026 — SPEC-42 (SPEC-34 del Backend): «Traer la agenda» en
  Integraciones (pestañas Conexiones / Traer la agenda, `?parte=agenda`)
  contra `/api/integration-connector` (`GET|PUT|DELETE`, `test`, `sync`).
  Formulario en 4 bloques (credenciales por tipo con secretos vacíos y
  «Guardado ✓», petición con marcadores, lectura con una fila por campo y
  tabla de estados, calendario con Encendido); a la derecha, fija, la tarjeta
  de estado (por día, errores desplegables) y Probar / Guardar / Sincronizar
  ahora / Borrar. Revisión local y 400 `{ field }` junto a su campo (baja y
  enfoca). Relee cada 3 s mientras corre. `connector.changed` →
  `conector.cambiado` (toast y relectura); franja en el marco del panel para
  el ADMIN con 3 fallos seguidos o detenida (`AvisoDelConector`, lee cada
  5 min). Lógica pura `lib/integraciones/conector.ts` (10 pruebas). `pedir`
  acepta 204. Muestra sin Backend en `/muestra-integraciones`
  (`?conector=ninguno|fallo|detenido`). Visto ahí. `verify` en verde (1282).

- 13-dic-2026 — SPEC-41: en `/tv` sin vincular el contenido y la tarjeta
  del código van juntos y centrados (`grid-template-columns: auto auto`,
  `justify-content: center`, 12u entre ellos): sin el hueco del medio.
  Visto a 1920×913 y 1920×1080 sin desbordes. `verify` en verde.

- 13-dic-2026 — SPEC-41: `/tv` sin vincular con un solo fondo liso
  (`#f3f7fd`): sin la onda transparente de arriba, sin la línea divisoria
  entre columnas y sin la franja del pie. `verify` en verde.

- 13-dic-2026 — SPEC-41: a pantalla completa (1920×1080) la columna
  izquierda de `/tv` llena su espacio: logo, título (10u), instrucción y
  pasos más grandes; las tres tarjetas siguen iguales (335×220). Sin
  desbordes a 1920×1080 ni 1920×913. `verify` en verde.

- 13-dic-2026 — SPEC-41: las tres tarjetas de pasos de `/tv` con ancho fijo
  (`31u`, 283×175 a 1920×913): iguales y sin crecer con la pantalla. Si se
  ven distintas, la pestaña tiene el CSS viejo (Ctrl+F5). `verify` en verde.

- 13-dic-2026 — SPEC-41 T-41.4: vinculación de `/tv` con cada texto en
  una línea (título, instrucción corta, pasos con título y detalle, píldoras
  y pie); columnas `minmax(0, 1fr) auto auto`. Visto a 1920×1080 y 1920×913
  sin desbordes. `verify` en verde.

- 13-dic-2026 — SPEC-41: `/tv` sin vincular (también la APK, que abre
  `/tv`) con el diseño de la imagen del dueño: logo Turnetix y «Turnetix
  TV», «Vincula este televisor», tres pasos con ícono, tarjeta con «Listo
  para vincular», QR, «Código temporal» y «Expira en»; pie con el aviso.
  Medidas con `--u` en `app/tv/vinculacion.module.css`. Al vincular, la
  cartelera se monta debajo de una carga liviana («Conectado como…», anillo
  y barra, 2,8 s + 0,5 s de desvanecer; `CargandoLaCartelera`). Visto en
  `/tv` con respuestas simuladas a 1280×720. `verify` en verde (1272).

- 13-dic-2026 — SPEC-40 (SPEC-37 del Backend): entrar sin el código del
  negocio. `/tv` ya no pide nada: `POST /api/screens/pairing` da un código
  de 6 dígitos (`482 193`) con QR a `/televisores/vincular?codigo=` y cuenta
  atrás; pregunta cada 3 s, pide el siguiente 20 s antes de vencer, 429 con
  `Retry-After`, tope de 15 s por petición. `proxy.ts` hace el
  `GET /api/screens/pairing/:id` y con `linked` guarda el token en la cookie
  del televisor (sin pasarlo a la página). QR con codificador propio
  (`lib/qr/codificar.ts`; `npm install uqr` no se permitió) que la prueba
  decodifica. Panel: «Vincular televisor» en cada sala y «Vincular / Cambiar
  aparato» (6 casillas, pegar `482-193`, 400 junto al campo, «Vinculaste:
  Chrome en Android TV, IP»); el PIN de 3 dígitos plegado como «Solo para
  televisores viejos». `/televisores/vincular` (login y vuelta con
  `volverA`). `/medico` con un campo «Tu PIN» (`JPG-482193`, mayúsculas,
  guion, teclado de letras y luego números), PIN viejo con el código del
  hospital, logo y nombre de `business` al entrar. PIN de médicos: sin
  escribir a mano, «PIN viejo», «Cambiar al PIN nuevo», «Generar los PIN
  nuevos» e «Imprimir». Se borraron `app/tv/IngresoConPin.tsx` y
  `app/admin/pines/EscribirPin.tsx`. Visto en `/tv` (respuestas simuladas),
  `/medico` y `/muestra-televisores`; PIN de médicos sin ver (pide `admin`).
  `verify` en verde (1272).

- 11-dic-2026 — SPEC-39 (SPEC-36 del Backend): Admisiones sin cita. Roles
  ADMINISTRADOR / ADMISIONISTA / PORTERO (`'OPERADOR'` renombrado en todo el
  código; un `OPERATOR` del Backend entra como admisionista). Contrato
  `lib/contratos/admisiones.ts`, traducción pura `lib/admisiones/backend.ts`
  y `lib/usuarios/backend.ts` (14 pruebas); `admissions.changed` →
  `admisiones.cambiadas`. Usuarios contra `/api/users` (sale de
  `/api/usuarios`, T-03.2) con rol en tarjetas y sala; puestos de admisión
  en cada sala de Televisores; `/operador/registrar` (portero, Enter-Enter,
  Deshacer, repetido con [No] enfocado) y `/operador/llamar` (puesto
  recordado, «Llamar siguiente: {nombre}» con la barra espaciadora,
  `stale_screen` sin error, orden libre). Televisor: la casilla con
  `roomId` va con el nombre en grande y «Admisiones · Puesto 1»
  (`conNombresDePantalla` no la toca). Muestras en `/muestra-admisiones` y
  `/pantalla/muestra?admision=2`. Visto ahí. `verify` en verde (1253).

- 11-dic-2026 — SPEC-32 T-32.7: la fila de la Ventanilla en dos pestañas,
  «En espera» (del Backend, con «Sigue» y el tiempo) y «Atendidos» (código,
  Atendido / No se presentó y la hora). `GET /counter` no trae los cerrados:
  la lista es lo que este equipo cerró hoy en esa ventanilla, guardada por
  día (Colombia) y ventanilla en el equipo (`lib/ventanilla/atendidos-del-equipo.ts`,
  5 pruebas; «Llamar siguiente» cuenta el que cierra como atendido).
  Indicadores: En espera, Espera máx., Atendidos hoy. Visto en
  `/muestra-ventanilla`. Si se quiere la lista de todos los equipos, el
  Backend tendría que darla.

- 11-dic-2026 — SPEC-32 T-32.6: en la Ventanilla real la tarjeta del turno
  salía en blanco (texto blanco sobre blanco) y la fila debajo: la pestaña
  tenía la hoja de estilos de antes del cambio, sin las clases nuevas. El
  fondo azul va ahora en `style` y la cuadrícula usa `lg:grid-cols-5` con
  `col-span-3/2`, clases que ya existían. `verify` en verde (1234).
  Después, pedido del dueño: la tarjeta pasa a azul claro (`#eff6ff` →
  `#dbeafe`, código en `brand-900`), Repetir y No se presentó blancos con
  borde azul, Atendido verde. Tu pestaña seguía con estilos viejos: el
  servidor ya los tenía; el CSS va con el mismo nombre y el navegador lo
  guardaba (Ctrl+F5). Tercera vuelta (siguió desarmado en su equipo: la
  tarjeta en una columna angosta y «Sigue en la fila» letra por letra): el
  armado (columnas 3:2, fila de botones, tamaño del código, barra) va en
  `app/operador/ventanilla/ventanilla.module.css`, que no depende de
  Tailwind. «Llamar siguiente» va dentro de la tarjeta principal, también
  con la ventanilla libre (antes, dos tarjetas). `verify` en verde (1234).
  Cuarta vuelta (aprovechar la pantalla): desde 1024 px las dos columnas
  llenan el alto bajo el encabezado, el código queda centrado y crece con
  ancho y alto (`clamp(3rem, min(9vw, 17vh), 11rem)`), la fila se desplaza
  sola; desde 1536 px la tarjeta toma más ancho. Celular: una columna con
  los botones apilados. Visto en 375, 1280×720, 1647×870 y 1920×1080.
  Quinta vuelta (el dueño: «se ve muy grande»): sin llenar el alto; las dos
  columnas a lo ancho con el alto de lo que llevan, código hasta 6,5 rem,
  «Ventanilla libre» compacta.

- 11-dic-2026 — SPEC-07 T-07.8: programas y especialidades del servicio.
  Prueba de usabilidad del paso: dos secciones plegables abiertas una sobre
  otra (ventana larga, dos campos), descripción repetida, «Se guardan al
  momento» junto a un «Guardar cambios» que no los guardaba, la burbuja del
  navegador al validar, sin aviso de repetidos, sin tildes. Ahora:
  `CatalogosDelServicio.tsx` con pestañas Programas / Especialidades y su
  cuenta; `CatalogoDelServicio.tsx` con campo «Agregar programa…» (Enter),
  sugerencias de un clic sin las que ya hay, repetido avisado al escribir
  (`lib/catalogo-del-medico/nombres.ts`, 5 pruebas), filas con iniciales,
  «Se ofrece a los médicos», interruptor, renombrar en la fila (Enter / Esc)
  y desactivados aparte. Pie: «Listo» si no hay datos sin guardar. Tildes en
  el modal. Muestra en `/muestra-servicios`. Visto ahí. `verify` en verde
  (1234).

- 11-dic-2026 — SPEC-32 T-32.6: Ventanilla rediseñada
  (`app/operador/ventanilla/PiezasDeLaVentanilla.tsx`). El turno abierto va
  en una tarjeta azul grande con «Atendiendo ahora», veces llamado, «Esperó»
  y «Llamado hace…», y Repetir llamado / Atendido / No se presentó dentro.
  Barra «Sigue en la fila» con el código siguiente y «Llamar siguiente»
  (apagado con «Nadie en espera» si no hay a quién llamar). A la derecha: En
  espera, Espera más larga (roja desde 25 min) y la fila con «Sigue» y el
  tiempo en verde / ámbar / rojo. Atajos S, R, A, N (no actúan en campos ni
  con ventanas abiertas). Muestra sin Backend en `/muestra-ventanilla` (solo
  desarrollo). Visto ahí. `verify` en verde (1229).

- 11-dic-2026 — PIN de médicos, segunda vuelta: columna «Acceso» con
  «Habilitado» / «Deshabilitado» (sin PIN: «Sin acceso»); PIN «Sin asignar».
  Sin PIN, un solo botón «Asignar PIN ▾» (Generar automáticamente / Escribir
  manualmente). Franja «N médicos de esta jornada no tienen PIN» con
  «Generar los N PIN»: confirma, los genera uno tras otro con barra de
  avance y muestra la lista con «Copiar lista». Menú del PIN: «Generar un
  PIN nuevo», «Cambiar manualmente», «Eliminar PIN». Sin ver a la vista
  (pide `admin`). `verify` en verde.

- 11-dic-2026 — PIN de médicos: los 3 botones por fila (Cambiar PIN,
  Escribir PIN, papelera) pasan a un menú «Opciones» con una línea de ayuda
  por opción (Generar PIN nuevo, Escribir el PIN, Quitar PIN en rojo). Sin
  PIN: «Escribirlo yo» y «Generar PIN». Médico con iniciales; columna
  «Entrada» con «Puede entrar» / «Bloqueado» junto al interruptor; tildes.
  Sin ver a la vista (pide `admin`). `verify` en verde.

- 11-dic-2026 — Avisos con listas largas: `components/ui/FranjaDeAviso.tsx`
  (ícono con número, título, qué pasa si no se arregla, hasta 3 nombres en
  pastillas con «+N más» y un botón). Consultorios: «N consultorios en uso
  no tienen número» → «Poner números» y números repetidos → «Revisar y
  unir»; médicos sin televisor usa la misma franja. Tildes en «Ponles número
  a los consultorios». Ejemplo en `/muestra-ui`. Revisados los demás avisos
  amarillos: son frases cortas, sin listas. `verify` en verde.

- 11-dic-2026 — Televisores: barra de arriba reorganizada. Título «Tus
  salas y televisores» con Actualizar y Nueva sala; resumen en tarjetas con
  ícono y una línea que explica cada estado (Salas, Televisores, En línea
  «Funcionando ahora», Sin conexión «Apagados o sin internet», Sin vincular
  «Falta poner su código en el TV»); los médicos sin televisor en una franja
  con campanita, número y «Ver cuáles». Visto en `/muestra-televisores`.
  `verify` en verde.

- 11-dic-2026 — SPEC-38 (SPEC-35 del Backend): pantalla solo de
  publicidad. `DisenoDelTelevisor` gana `encabezado` (`showHeader`); Turnos
  se puede apagar (al menos una parte visible); `publicidad` de `adsOnly`.
  Editor: interruptores por parte y "Mostrar encabezado", aviso morado,
  plantillas "Con turnos" / "Publicidad", "Qué muestra" y "Columna" apagadas
  con nota, sugerencia de sonido del video. Lista con etiqueta "Publicidad".
  `/tv`: sin encabezado usa todo el alto; de publicidad sin Turnos, campana
  ni voz. La muestra sin Backend rechaza las tres apagadas. Visto en
  `/muestra-televisores` (el Televisor 1 de la muestra quedó de publicidad).
  `verify` en verde.

- 11-dic-2026 — SPEC-35: el aviso «Estos médicos no salen en ningún
  televisor» deja de ser un bloque amarillo con nombres seguidos. Ahora es
  una campanita con el número que vibra (`animate-campana`, quieta con
  movimiento reducido) en la barra de Televisores, y abre una ventana
  (`AvisoDeMedicosSinTelevisor.tsx`): cómo arreglarlo, buscador desde 8,
  médicos por servicio con iniciales. La muestra sin Backend trae 8 médicos
  de ejemplo. Visto en `/muestra-televisores`. `verify` en verde.

- 11-dic-2026 — SPEC-37 (SPEC-32 del Backend): Integraciones
  (`/admin/integraciones`, solo ADMIN, también en Ajustes → Sistema) contra
  `/api/integrations`: tarjetas con uso y webhook, crear/editar con
  plantillas, ventana de secretos que no se cierra sola (`Modal sinCerrar`)
  con copiar y `.env`, rotar con confirmación, borrar escribiendo el nombre,
  entregas con filtros y Reintentar. `/desarrolladores` pública, armada con
  `GET /api/v1/integration/spec` (ejemplos curl/JS/Python generados, tema
  oscuro, anclas). Lógica pura en `lib/integraciones/` (10 pruebas).
  SPEC-36 retirada: sin «Entrar en modo de prueba» en el login ni su
  proveedor, cookie, aviso ni cortes en servidor y proxy; queda
  `backend-de-prueba.ts` para `/muestra-televisores`. `verify` en verde (1222).
  Ojo: `next dev` abierto antes no ve las clases de Tailwind de archivos
  nuevos hasta reiniciarlo.

- 11-dic-2026 — SPEC-35 T-35.13: la vista previa del televisor lee las
  columnas de Ajustes → Cartelera (con solo Paciente y N.º se ve así);
  ejemplos con nombres reales y botón «Nombres largos». `verify` en verde.

- 11-dic-2026 — SPEC-35 T-35.12: la cartelera elige una o dos columnas según
  el diseño de la pantalla (antes, siempre dos desde 8): hasta 5 una, desde
  10 dos si caben, de 6 a 9 la de letra claramente mayor. De fábrica: una
  hasta 9. `planDeCartelera` acepta un corte fijo (pruebas). `verify` en verde.

- 11-dic-2026 — SPEC-36: modo de prueba sin Backend (solo `next dev`).
  «Entrar en modo de prueba» en el login; Backend de prueba en el navegador
  (`components/modo-prueba/`) con 14 consultorios y datos en `localStorage`.
  SPEC-35 T-35.11 (fotos del dueño): las filas de la cartelera llenan todo el
  alto (`HOLGURA_DE_FILA` 1,7 → 3), etiquetas «Servicio»/«N.º» más grandes
  (`ETIQUETA_EM` 0,58 → 0,66; con más se angostaban los nombres), sin
  «Módulos personalizables», vista previa con 12 y 14 turnos (todos a la
  vista), editor del televisor sin salirse por la derecha en pantallas
  angostas. `verify` en verde (1211).

- 11-dic-2026 — SPEC-35 T-35.10: «Ver en pantalla completa» en el editor del
  televisor (también tocando la miniatura): la misma cartelera de `/tv` con
  lo que se está editando, sin guardar, y turnos de ejemplo (3/6/10).
  Turnos de ejemplo comunes en `lib/turnos/casillas-de-ejemplo.ts` (también
  `/pantalla/muestra`). Para probar sin Backend ni sesión: `npm run dev` y
  `/muestra-televisores`. `verify` en verde (1211).

- 11-dic-2026 — SPEC-35 segunda vuelta (pedido del dueño: «organízalo
  más, que se vea profesional»). Editor del televisor con menú lateral fijo
  (vista previa, estado, código; grupos Pantalla / Turnos / Televisor con
  resumen de cada parte y marca de cambios o problema) y alto fijo; abre en
  Diseño. `Modal` gana `size="3xl"` y `cuerpo="lleno"`; las flechas
  arriba/abajo mueven pestañas verticales (`indiceTrasTecla(..., vertical)`).
  «Copiar de otro televisor» en la cabecera (Diseño, Videos e imágenes, Qué
  muestra). Videos e Imágenes en dos pestañas. Columna Servicio con 4
  opciones y ejemplo. Lista con resumen (salas, televisores, en línea, sin
  vincular) y tarjetas con borde y «Configurar». Fotos en
  `docs/diseno/televisores/`. `verify` en verde (1210).

- 10-dic-2026 — SPEC-35: rediseño de la pestaña Televisores. «Código de
  vinculación» (también en `/tv`), «Sin televisor vinculado»; tarjeta con
  marco y vista previa clara; editor con un solo «Guardar cambios», pestaña
  Vinculación, menú «Más»; diseño por arrastre con 8 asas, empuje a la
  vecina y sin campos X/Y; Contenido con «todas/específicas», subir desde el
  televisor, reutilizar de otro televisor. Fondo de la sala ya no sube ni
  borra. Muestra en `/muestra-televisores` (solo desarrollo, Backend
  simulado). Lint, typecheck y 1209 pruebas en verde; build sin correr.

- 10-dic-2026 — SPEC-34 (SPEC-30/31 del Backend): salas con sus
  televisores. Se borraron los grupos y el PIN general (componentes,
  `grupos-del-backend.ts`, su contrato y 2 archivos de pruebas). Contratos
  `lib/contratos/salas.ts` y `cobertura-de-televisor.ts`; traducción pura
  `lib/pantallas/salas-del-backend.ts` y `diseno-del-televisor.ts`
  (cuadrícula 12×12, plantillas, mismos textos de error que el servidor;
  16 pruebas). `/tv`: el vínculo dice "Conectado como {nombre}" y la sala;
  `GET /screens/board` trae `screen` y la cartelera se arma en la
  cuadrícula (Turnos, Video en lista con volumen bajo mientras suena un
  llamado, Imágenes en pase); sin `screen` se ve como antes. `screen.changed`
  → `televisor.cambiado` (relee la foto en `/tv` y las salas en el panel).
  Panel Televisores: salas por piso, televisor dibujado con su mini
  diseño, estado del aparato, PIN con ojo y copiar, crear sala y
  televisor, arrastrar salas y televisores (HTML5, sin librerías: D-1),
  "Aplicar diseño a toda la sala", relectura cada 30 s con la pestaña a la
  vista. Editor por pestañas (General, Qué muestra, Columna Servicio,
  Diseño con arrastre y bordes, Contenido de la galería, PIN y aparato con
  Desconectar = `POST unlink` y Borrar = `DELETE`), aviso si otro lo
  cambió. Sin probar a la vista (pide `admin.prueba`). `verify` en verde
  (1198).

- 10-dic-2026 — Ajustes → Televisores (pedido del dueño): "Grupos de
  televisores" va primero y se quitó la tarjeta "PIN de los televisores"
  (PIN general, código del negocio, Cambiar PIN). El PIN general se sigue
  leyendo para ofrecer pasarlo a un grupo. `codigoDelNegocio` ya no baja a
  Ajustes. `verify` en verde.

- 10-dic-2026 — SPEC-33 (SPEC-29 del Backend): Estadísticas vuelve al menú
  (`/admin/estadisticas`, llave `statistics`, sale en Usuarios). Contrato
  `lib/contratos/estadisticas.ts`, traducción pura
  `lib/estadisticas/backend.ts` (7 pruebas): `null` → "—", horas rellenas
  entre la primera y la última, "muestra pequeña" con menos de 5. Pantalla
  reescrita (la del monolito pedía `/api/turnos/estadisticas`): periodo,
  servicio y profesional; tarjetas Turnos, Atendidos, Ausentes,
  Inasistencia; Espera y Atención con mediana, "9 de cada 10" y un "?";
  aviso de atenciones sin confirmar; gráficas en SVG propio (turnos y
  atendidos por día con la espera en una gráfica aparte debajo, no en un
  segundo eje; llegadas por hora con la espera encima); tablas por servicio,
  por profesional y Ventanilla (solo con filas). "Hoy" relee cada 60 s con
  la pestaña a la vista; 429 espera `Retry-After` y reintenta una vez; el
  error se muestra con el `message` del servidor. Sin probar a la vista
  (pide `admin`). `verify` en verde (1202).

- 10-dic-2026 — SPEC-32 (SPEC-28 del Backend): filas por orden de llegada.
  Contrato `lib/contratos/ventanilla.ts`, traducción pura
  `lib/ventanilla/backend.ts` (6 pruebas). "Entregar turno"
  (`/operador/entregar-turno`, llave `walk-in`): botón grande por servicio
  con cuántos esperan, todos apagados con un `POST` en vuelo, comprobante
  (`VentanaDelComprobante`, ahora exportada: sin médico ni hora muestra el
  servicio) e impresión en tirilla de 80 mm por un `iframe` escondido
  (`components/ventanilla/imprimir-comprobante.ts`), "Entregados hace poco"
  con Reimprimir (`/tickets/:id/receipt`). "Ventanilla"
  (`/operador/ventanilla`, llave `counter`): servicio y ventanilla de
  `/counter/options`, guardados en `localStorage`
  (`turnos-ventanilla-del-equipo`), "Cambiar ventanilla"; "Atendiendo" en
  grande, fila anónima, Llamar siguiente / Repetir (`timesCalledSeen`) /
  Atendido / No se presentó siempre con `openTicketId`; 404 suave, 409
  `stale_screen` pone `openTicket`, otro 409 al llamar ofrece cambiar de
  ventanilla. En vivo con el canal del personal (`interesaALaVentanilla`).
  Las dos secciones son de rol ADMINISTRADOR en el catálogo (el admin las
  tiene siempre; a un operador hay que marcárselas) y salen en Usuarios.
  Sin probar a la vista (pide `admin`). `verify` en verde (1195).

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
