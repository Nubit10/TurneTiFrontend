# SPEC-43 — El televisor muestra consultorios y tiene varios aparatos

> Cambiada por la SPEC-73 (25-dic-2026): cada televisor tiene una sola lista; ya no hay «Los de su sala».

> Backend: SPEC-38 (`docs/specs/SPEC-38-televisor-por-consultorios-y-varios-aparatos.md`
> del Backend), implementada y verificada. Cambia lo de SPEC-34 y SPEC-40 en
> dos puntos: **qué muestra** cada televisor y la **vinculación**. Lo demás
> (diseño, videos e imágenes, columna Servicio, publicidad, puestos) no cambia.

## Qué cambia

1. Un televisor muestra `show: 'room' | 'offices' | 'all'`: los consultorios
   de su sala (de fábrica), los que se elijan (`officeIds`, al menos uno) o
   todo el negocio. Se quitan `showAll` y `coverage` (mandarlos es 400).
2. Un televisor tiene hasta **3 aparatos** (`devices`). Vincular **agrega**
   uno (`POST /screens/:id/pair { code, name? }`). Cada aparato tiene nombre,
   voz, estado, versión, equipo e IP; se edita con `PATCH /screen-devices/:id`
   y se quita con `DELETE /screen-devices/:id`. `POST /screens/:id/unlink`
   desvincula todos.
3. Cada consultorio puede estar en una sala (`roomId`).
   `PUT /rooms/:id/offices { officeIds }` deja la lista completa (uno de otra
   sala se mueve). `GET /rooms` trae `rooms[].offices`.
4. `GET /screens/uncovered-doctors` pasa a `GET /screens/uncovered-offices`.

## Pantallas

- **Salas** → cada sala con «Consultorios de esta sala»: lista (número,
  nombre, servicio; inactivos en gris), quitar uno y «Agregar consultorios»
  (selector con buscador, por servicio, sin los puestos de admisión; el de
  otra sala dice «En …» y avisa «Se moverá a esta sala»). Guardar =
  `PUT /rooms/:id/offices` con la lista completa.
- **Consultorios** (ficha) → campo «Sala» con «Sin sala»
  (`PATCH /offices/:id { roomId }`); no sale en los puestos de admisión.
- **Televisor → Qué muestra**: tres tarjetas (Los consultorios de su sala /
  Elegir consultorios / Todo el negocio). La primera lista los de la sala y
  «Cambiar los consultorios de la sala»; sin ninguno, aviso ámbar. La
  segunda: casillas por servicio, buscador, «Marcar todos» por servicio y la
  sala de cada uno. «Copiar de otro televisor» copia `show` y `officeIds`.
- **Televisor → Aparatos (N/3)** (antes Vinculación): una fila por aparato
  (nombre editable, Conectado / Visto hace X, versión, equipo, IP, «Con voz»,
  Desvincular con confirmación), «+ Agregar aparato» (código y nombre
  opcional; apagado con 3), ayuda de la voz doble. En «Más» del pie:
  «Desvincular todos».
- **Tarjeta del televisor**: «2 aparatos · 1 conectado».
- **Aviso**: «Consultorios que no salen en ningún televisor» (solo con
  `applies`): número, nombre, servicio, médico de hoy y enlace a su sala.
- **`/tv`**: `screen.device { id, name, voice }` de la foto se lee (el
  servidor ya quita la voz al aparato sin voz).

## Tareas

- T-43.1 Contrato y traducción pura (`lib/contratos/salas.ts`,
  `lib/pantallas/salas-del-backend.ts`, `vinculacion.ts`) con pruebas.
- T-43.2 Consultorios de la sala y campo Sala del consultorio.
- T-43.3 Qué muestra (tres tarjetas) y Aparatos (N/3) en el editor, ventanas
  de vincular y `/televisores/vincular`.
- T-43.4 Aviso de consultorios sin televisor; muestra sin Backend
  (`/muestra-televisores`).
- T-43.5 Prueba por el túnel (pasos 1-7 de la guía del Backend).
  **Falta:** la contraseña de `admin`.

## Fuera

- El médico de hoy junto a cada consultorio en «Elegir consultorios» (la
  pista solo sale en el aviso, que la trae del servidor).
