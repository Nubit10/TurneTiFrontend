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
  (lint 0 avisos, typecheck, 1009 pruebas, build).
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
| SPEC-05 Tiempo real | propuesta: depende de SPEC-03 |
| SPEC-07 Programas y especialidades | en progreso: conectado; falta probar por el túnel con `admin` |
| SPEC-06 Página de inicio pública | en progreso: hecha la página; falta D-2 (indexar) |
| SPEC-09 Planes | hecha; D-1: pantalla en TV propio; D-2: foto del portátil con módulos reales |
| SPEC-08 Demo interactiva del digiturno | en progreso: hecha; falta que el dueño la pruebe con sonido |

## Tablero de tareas

### Bloqueadas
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
- T-08.3 Probar la demo (`/demo`) con sonido en un equipo con voz en
  español (Chrome trae "Google español").
- T-06.3 Resolver D-2 de SPEC-06 (`noindex`).
- T-04.0 Resolver D-1 (paleta), D-2 (íconos), D-3 (Tailwind 4) de SPEC-04.
- T-04.1 … T-04.6 Migración visual por fases (SPEC-04).
- T-05.1 Confirmar si el Backend expone WebSockets (SPEC-05).
- T-02.4 Refresh token, si el Backend lo ofrece.
- Despliegue solo-Frontend: revisar `deploy/` (nginx, systemd, APK) y escribir
  su guía. La guía anterior está en `docs/backend/`.

### En progreso
- T-03.1 Contrato contra el Backend real (Swagger en `<TURNOS_API_URL>/api/docs`).
  Hecho: login `{ username, password }`, roles ADMIN/OPERATOR, renovación con
  `check-status`, cabecera `ngrok-skip-browser-warning`, respaldo de
  `/api/version` y `/api/marca/logo` (`lib/backend/rutas-pendientes.ts`).
  Pendiente: `/api/auth/check-status|sections|password` chocan con Auth.js
  en el navegador; claves de `sections` contra el menú; resto de rutas del
  monolito (aún no existen en el Backend).

### Completadas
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
