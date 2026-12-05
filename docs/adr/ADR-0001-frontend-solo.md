# ADR-0001 — Este repositorio es solo Frontend

Fecha: 5-dic-2026. Estado: aceptada.

## Contexto

El proyecto nació como monolito Next.js con Prisma y PostgreSQL. El dueño del
proyecto decidió separar: la lógica de negocio y los datos van a un Backend
externo, y este repositorio queda como Frontend.

## Decisión

- Sin base de datos, ORM, migraciones ni route handlers de negocio.
- Único route handler: `app/api/auth/[...nextauth]` (sesión del Frontend).
- Todo dato sale del Backend por el contrato de SPEC-03. Cambiar de Backend es
  solo cambiar `TURNOS_API_URL`.
- Los tipos del contrato viven en `lib/contratos/` (y en los DTO heredados).
- Las reglas puras de presentación pueden quedarse en `lib/<dominio>/`; las que
  deciden negocio (quién puede llamar, cuándo se cierra un turno) son del
  Backend aunque el Frontend las repita para dar respuesta inmediata.

## Consecuencias

- El Frontend no funciona sin Backend.
- Las pruebas del Frontend cubren presentación, cliente REST, sesión y proxy.
- Lo borrado queda en el historial de git (commit `2b47276` y anteriores).
