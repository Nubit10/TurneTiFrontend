# SPEC-01 — El proyecto queda solo como Frontend

Estado: hecha (5-dic-2026). Alcance: todo el repositorio. Contrato con el
Backend: se conserva (SPEC-03).

## Problema

El repositorio era un monolito Next.js: páginas, 90 route handlers en
`app/api`, ~320 archivos de lógica en `lib/`, Prisma con 40+ migraciones sobre
PostgreSQL, scripts de VPS (PostgreSQL, respaldos, voz Piper) y 298 pruebas,
la mayoría del servidor. La lógica de negocio pasa a un Backend externo y este
proyecto debe quedar solo como Frontend.

## Hecho

1. **Borrado del Backend local** (sigue en el historial de git, commit
   `2b47276`):
   - `app/api/**` menos `app/api/auth/[...nextauth]` (sesión de Auth.js).
   - `prisma/` (esquema, migraciones, seed), `lib/prisma.ts`,
     `instrumentation.ts`, `scripts/cambiar-contrasena.ts`.
   - 180 archivos de `lib/` que el Frontend ya no alcanzaba (repositorios
     Prisma, en memoria, realtime del servidor, seguridad, voz, citas,
     demostración...), más `lib/fondos/cloudinary.ts`.
   - 184 archivos de prueba de lógica del servidor y 8 ayudantes de prueba.
   - `deploy/respaldo-db.sh`, `deploy/instalar-vps.sh`,
     `deploy/instalar-voz.sh`; pasos de base en `deploy/actualizar.sh` y
     `deploy/turnos.service`.
   - Dependencias: `@prisma/client`, `prisma`, `bcryptjs`, `@types/bcryptjs`,
     `exceljs`, `geoip-lite`. Scripts `db:*` y `cuenta:contrasena`.
2. **Contratos conservados** en `lib/contratos/` (eventos en vivo, seguridad,
   grupos de televisores, autenticación) y en los tipos DTO que ya existían
   (`lib/turnos/types.ts`, `*/repository.ts`).
3. **Conexión al Backend** (ver `docs/arquitectura/frontend.md`):
   `lib/backend/` (servidor) y `proxy.ts` (reenvío de `/api/*` con Bearer).
4. **Sesión** contra el Backend: SPEC-02.
5. Documentación del monolito que describe infraestructura del Backend
   movida a `docs/backend/` como referencia.

## Cómo se decidió qué borrar

Script de cierre de imports desde las entradas del Frontend (`app/**` sin
`app/api`, `components/**`, `proxy.ts`): lo no alcanzado se borró. Los tipos
que el Frontend importaba de módulos con lógica del servidor se extrajeron a
`lib/contratos/`. Al final ningún archivo alcanzado importa Prisma ni
`node:*` de servidor, salvo `lib/backend/*` (`server-only`, a propósito).

## No se tocó

- Bases de datos externas (Supabase/PostgreSQL): ninguna se modificó.
- `.env` local del usuario.
- `android-pantalla/` (app del televisor, es un cliente).
- Proyectos de referencia.

## Criterios de aceptación

1. Sin `prisma`, `@prisma/client` ni `DATABASE_URL` en el código. ✔
2. `app/api` solo contiene `auth/[...nextauth]`. ✔
3. `npm run lint`, `typecheck`, `test` (1009 en verde) y `build`. ✔
4. Las pantallas siguen llamando a `/api/*` y el proxy las lleva al Backend. ✔
   (probado con `tests/proxy-backend.test.mjs`; sin Backend real todavía)

## Riesgos

- Hasta tener el Backend (SPEC-03), el Frontend arranca pero cada pantalla con
  datos falla con "Sin conexión con el servidor".
- El Backend debe aceptar Bearer donde el monolito leía la cookie de Auth.js.
