# SPEC-25 — Grupos de televisores contra el Backend

Estado: reemplazada por SPEC-34 (10-dic-2026): el Backend quitó los grupos y el PIN general. Corresponde a la SPEC-21 del Backend.
Alcance: `lib/contratos/grupos-de-televisores.ts`,
`lib/pantallas/grupos-del-backend.ts` (nueva, pura),
`lib/pantallas/televisores-del-backend.ts` (`groupId`, `cededTo`,
`cededInUse`), `app/admin/pantallas/` (sección de grupos, selector de grupo
en la lista de televisores, PIN general cedido).

## Problema

La sección "Grupos de televisores" del panel (grupo con PIN propio y
cobertura por servicio, programa y especialidad; columna "Servicio" por
grupo; pasar el PIN general a un grupo) llamaba a rutas del monolito
(`/api/pantallas/grupos/*`, `/api/turnos/*`). Tras SPEC-23 el contrato quedó a
medias y el Frontend no compilaba. El panel real de Televisores no tenía
grupos.

## Contrato (Backend)

Ver la cabecera de `lib/contratos/grupos-de-televisores.ts` (no cambiarlo solo
aquí). Bearer del personal y sección `screens`; 403 sin ella, 404 con un id de
otro negocio; los errores traen `message` en español y se muestran tal cual.

- `GET /screen-groups` → `{ groups }`; `POST /screen-groups { name, coverage }`
  → 201 `{ group, pin }`.
- `PATCH /screen-groups/:id` con UN cambio: `{ name }`, `{ coverage }` o
  `{ isActive }`.
- `POST /screen-groups/:id/pin` (PIN nuevo) y `/general-pin` (el PIN general
  pasa al grupo) → `{ group, pin }`.
- `GET|PUT /screen-groups/:id/presentation` (`null` = como la general).
- `GET /screen-groups/uncovered-doctors` → `{ applies, professionals }`.
- `PUT /screens/:id/group { groupId | null }`.
- `GET /screens` trae `groupId` en cada televisor y `cededTo`/`cededInUse` en
  el PIN general. El televisor no cambia: `board`/`stream` ya llegan filtrados.

## Diseño

- Traducción pura en `lib/pantallas/grupos-del-backend.ts`: grupo, cobertura
  (`all`→`todo`, `generalConsultation`→`sinPrograma`, `programIds`,
  `specialtyIds`) y presentación (`program`/`specialty`/`programOrSpecialty`/
  `service` ↔ `programa`/`especialidad`/`programaOEspecialidad`/`servicio`),
  en los dos sentidos. Un grupo sin `id` o sin nombre se descarta.
- Las piezas de pantalla que ya existían (`EditorDeGrupo`, `FilaDeGrupo`,
  `PinDeGrupo`, `SelectorDeGrupo`, `ColumnaServicioDelGrupo`...) siguen con
  los tipos en español; solo cambian las rutas y los cuerpos.
- El catálogo sale de `/api/services?all=true`, `/api/programs`,
  `/api/specialties`; los consultorios de la columna, de
  `/api/offices?all=true`.
- Panel Televisores: bajo la lista, la sección de grupos; en cada televisor,
  el selector de grupo (solo si hay grupos activos o un televisor con grupo).
  Si el PIN general pasó a un grupo se dice en lugar de mostrar el número, y
  el botón ofrece un PIN general nuevo.

## Tareas

- [x] T-25.1 Contrato y traducción pura con pruebas.
- [x] T-25.2 Rutas del Backend en la sección de grupos, editor, PIN y selector.
- [x] T-25.3 Grupos, selector y PIN cedido en el panel real de Televisores.
- [ ] T-25.4 Prueba por el túnel con `admin`: crear un grupo con un servicio,
  vincular `/tv` con su PIN y ver solo ese servicio; mover un televisor de
  grupo; pasar el PIN general a un grupo; columna Servicio por grupo; aviso
  de médicos sin televisor.

## Criterios de aceptación

1. "Nuevo grupo" crea el grupo y muestra su PIN.
2. Un televisor vinculado con el PIN del grupo sale con ese grupo en la lista
   y su cartelera muestra solo lo cubierto.
3. Cambiar el grupo de un televisor pide confirmación y se ve en vivo.
4. "Usar el PIN general" pasa el número al grupo; el panel lo avisa.
5. Desactivar un grupo lo saca del selector (salvo en sus televisores).

## Decisiones abiertas

- Ninguna por ahora. La guía del Backend no estaba a mano al escribir esta
  spec: el contrato se tomó de `lib/contratos/grupos-de-televisores.ts`.
