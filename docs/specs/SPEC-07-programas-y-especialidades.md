# SPEC-07 — Programas y especialidades contra el Backend DigiTurno

Estado: en progreso (6-dic-2026). Alcance: pantalla `/admin/servicios`
(servicios, programas y especialidades), `lib/backend/config.ts`.
Contrato con el Backend: cambia (ver "Contrato"). En el Backend es su SPEC-05.

## Problema

La pantalla Servicios pedía las rutas del monolito (`/api/turnos/servicios`,
`/api/turnos/programas`, `/api/turnos/especialidades`), que el Backend real no
tiene: la pantalla quedaba vacía. Además `TURNOS_API_URL` escrita con `/api`
al final (como la da el Swagger) hacía pedir `/api/api/...` (404 en el login).

## Propuesta

1. `urlDelBackend` acepta la URL con o sin `/api` final.
2. Servicios, programas y especialidades se piden a `/api/services`,
   `/api/programs` y `/api/specialties`. La traducción inglés ↔ español vive en
   `lib/catalogo-del-medico/backend.ts` (TypeScript puro, con pruebas).
3. Se cargan todos los programas y especialidades sin filtro y cada servicio
   muestra los suyos (`servicioId`). Inactivos atenuados, con "Reactivar".
4. Si borrar un programa o especialidad da 400, se muestra el mensaje y se
   ofrece "Desactivar en su lugar". Si borrar un servicio da 400 ("…tiene
   programas."), el mensaje se muestra tal cual.
5. Sin la sección `services` (o el administrador con las de su rol) la
   pantalla es de solo lectura: sin crear, editar, activar ni borrar.

No cambia: la ficha de Profesionales y los televisores siguen con las rutas
del monolito (la asignación a médicos es la SPEC-06 del Backend).

## Contrato

`lib/contratos/catalogo-de-servicios.ts`. Resumen:

| Verbo | Ruta | Cuerpo | Respuesta |
| --- | --- | --- | --- |
| GET | `/api/services?all=true` | — | 200, activos e inactivos |
| POST/PATCH | `/api/services[/:id]` | `{ name, prefix, queueMode, isActive }` | 201/200 |
| DELETE | `/api/services/:id` | — | 204, o 400 si tiene programas o especialidades |
| GET | `/api/programs[?serviceId=]` | — | 200, activos e inactivos, por nombre |
| POST | `/api/programs` | `{ name, serviceId }` | 201 |
| PATCH | `/api/programs/:id` | `{ name?, isActive? }` (sin `serviceId`) | 200 |
| DELETE | `/api/programs/:id` | — | 204, o 400 → ofrecer desactivar |

Igual con `/api/specialties`. Elemento: `{ id, name, serviceId, isActive,
createdAt, updatedAt }`. `queueMode`: `SHARED` = `COMPARTIDA`,
`BY_PROFESSIONAL` = `POR_PROFESIONAL`.

## Ajustes del negocio (6-dic-2026)

Ajustes (`/admin/ajustes`) y Pantalla (`/admin/pantalla`) contra el Backend.
Adaptador puro `lib/ajustes-del-negocio/backend.ts` (pruebas en
`tests/ajustes-del-negocio.test.mjs`), hook `app/admin/ajustes/useAjustesDelNegocio.ts`.

| Verbo | Ruta | Sección | Cuerpo | Respuesta |
| --- | --- | --- | --- | --- |
| GET | `/api/settings` | `settings` o `display` | — | `{ soundEnabled, volume, footerMessage, appointmentMinutes, morningStart, morningEnd, afternoonStart, afternoonEnd, sectionNames, version, updatedAt }` |
| PUT | `/api/settings` | `settings` o `display` | `{ version, ...solo lo que cambia }` (`sectionNames` va entero) | ajustes con `version` nueva · 409 si otro guardó |
| GET/PUT | `/api/settings/close-rules` | `settings` | `{ morningCutoff, afternoonCutoff, closeGraceMinutes }` | reglas |
| GET | `/api/settings/section-names` | cualquiera | — | `{ [llave]: nombre }`, solo las renombradas |

- Cada ventana manda la `version` y solo sus campos. 409: se muestra el
  mensaje, se cierra la ventana y se recarga con `GET /api/settings`.
- Pantalla (operador con solo `display`): manda `{ version, volume }`.
- El menú, los títulos y Usuarios toman los nombres de
  `GET /api/settings/section-names` en cada petición (`RoleShell`).
- Llaves de sección mapeadas a rutas (`RUTA_DE_LA_LLAVE`): `services`,
  `offices`, `professionals`, `appointments`, `agenda`, `settings`, `display`.
  "Nombres del sistema" solo ofrece esas; las demás esperan T-03.1.
- Lo que el Backend aún no guarda (voz del llamado, columnas, abreviaturas,
  fondo de la pantalla) se ve apagado con "Aún no se guarda en el servidor".

## Decisiones pendientes

- D-1: las secciones del Backend son claves (`services`, `professionals`) y el
  menú del Frontend usa rutas (`/admin/servicios`). Hasta mapearlas (T-03.1),
  un operador con solo `professionals` no entra a `/admin/servicios`, así que
  la prueba 6 (lista sin botones) solo se puede hacer cuando se mapeen o en
  la ficha de Profesionales.

## Tareas

- [x] T-07.1 `TURNOS_API_URL` con o sin `/api`.
- [x] T-07.2 Servicios, programas y especialidades contra el Backend.
- [x] T-07.3 Solo lectura sin la sección `services`.
- [ ] T-07.4 Prueba por el túnel con `admin` de `hospital-chinu` (pasos 1-5
  de la guía del Backend). Necesita la contraseña del usuario.
- [ ] T-07.5 Prueba 6 con un operador, tras D-1.
- [x] T-07.6 Ajustes, cierre automático, volumen de Pantalla y nombres del
  menú contra `/api/settings*`.
- [ ] T-07.7 Prueba de Ajustes por el túnel con `admin` (pasos 1-6 de la
  guía: version N/N+1, 409, tope 12:35, `offices: "Salas"`, restaurar).
- [x] T-07.8 Programas y especialidades del servicio tras una prueba de
  usabilidad: pestañas con su cuenta en vez de dos secciones plegables,
  agregar con Enter o con sugerencias de un clic, repetido avisado al escribir
  (sin tildes ni mayúsculas, `lib/catalogo-del-medico/nombres.ts`),
  desactivados aparte, renombrar en la fila (Esc cancela), «Listo» en vez de
  «Guardar cambios» cuando no hay datos sin guardar. Muestra en
  `/muestra-servicios` (solo desarrollo).
- [x] T-07.9 Ventana del servicio sin pasos (pedido del dueño, 21-dic-2026).
  Primero «¿Cómo atiende este servicio?»: Ventanilla o Consultorio.
  - Ventanilla: una sola pantalla, sin programas ni especialidades. Si los
    tenía de antes, avisa y deja quitarlos («Ver y quitar»); no se borran solos.
  - Consultorio: pestañas Datos, Programas y Especialidades. «Crear y
    continuar» deja la ventana abierta en Programas.
  - Prefijo propuesto con el nombre, ejemplo del turno y aviso si está repetido
    (se quitó con SPEC-48: ya no hay prefijo).
  - Eliminar queda al final de Datos, con su confirmación. Pie: «Listo» sin
    cambios; «Cancelar» y «Guardar cambios» si los hay.
- [x] T-07.10 Profesionales con el mismo criterio (pedido del dueño,
  21-dic-2026). Muestra en `/muestra-profesionales` (solo desarrollo).
  - Ficha en 3 pasos (`FichaDelProfesional.tsx`), antes 4: Datos (nombre,
    servicio, activo), Consultorio y jornada, Programas y especialidades (a la
    vista, sin desplegar). «Consultorio fijo» y «Siempre día completo» salen
    solo cuando aplican. Se probó en una sola pantalla y el dueño la
    descartó: todo junto se veía pesado.
  - Al editar se salta a cualquier paso y «Guardar» sale en todos si hay
    cambios. El nuevo se crea en el paso 2 y, si su servicio tiene catálogo,
    sigue en el 3. Sin cambios, «Listo» no llama al servidor.
  - Lista: filtros en un renglón como Citas, programas bajo el servicio, la
    jornada habitual solo si hoy hace otra, y «Horario» solo si el Backend lo
    manda (hoy no lo manda).
- [x] T-07.11 Programas y especialidades del profesional en dos tarjetas lado a
  lado (pedido del dueño, 21-dic-2026; las pastillas sueltas se veían
  desordenadas). Cada una con ícono, cuenta («2 de 3 marcados», «Ninguno
  marcado: consulta general») y una fila por opción que se marca tocándola
  entera. Desde 8 opciones sale un buscador sin tildes. En celular, apiladas.
- [x] T-07.12 Ventana del servicio (pedido del dueño, 21-dic-2026): las pestañas
  ocupan todo el ancho y salen al elegir «Consultorio», sin esperar a guardar.
  El botón es siempre «Guardar cambios» o «Crear servicio» (el dueño descartó
  «Siguiente»). Mientras no esté guardado como consultorio, Programas y
  Especialidades dicen que primero hay que guardar. Al guardar, la ventana sigue
  abierta: el recién creado pasa a Programas; el que ya existía no se mueve. Si falta un dato, vuelve a Datos y lo señala. La ayuda del
  prefijo explica qué es.
- [x] T-07.13 Botones de todas las ventanas (pedido del dueño, 21-dic-2026): sin
  «Listo» ni «Entendido». Al editar (servicio, profesional) el botón principal es
  siempre «Guardar cambios»; sin cambios solo cierra, sin llamar al Backend. Las
  ventanas que solo informan dicen «Cerrar». Al confirmar, el botón dice la acción
  («Borrar conexión», «Generar PIN», «Cargar agenda»), no «Sí, …». «Siguiente» y
  «Atrás» quedan solo en las ventanas por pasos.
- [x] T-07.14 Ventana del consultorio (pedido del dueño, 21-dic-2026),
  `app/admin/modulos/ModalDelConsultorio.tsx`: Nombre y «Número (opcional)» en
  un renglón, muestra de la franja del televisor en vivo (`rotuloEnElTelevisor`,
  la regla de la cartelera), Servicio y Sala lado a lado, y al final quién lo
  ocupa hoy (no sale si no hay dato). El Backend usa `number` (escrito); si es
  `null`, el del nombre (`effectiveNumber`); si tampoco hay, el televisor
  muestra el nombre («Obstetricia»). Un consultorio sin número deja de tratarse
  como error. Límite: si el nombre trae un número, el televisor siempre lo usa;
  mostrar solo el nombre en ese caso pide un campo nuevo del Backend.
  Muestra en `/muestra-consultorios`.
- [x] T-07.15 Campo «Nombre en la pantalla» (`screenName`, SPEC-43 del Backend,
  21-dic-2026).
  - Lo que ve y oye el paciente, en este orden: `screenName`, `number`, el número
    del nombre, el nombre. La muestra de la ventana usa la misma regla
    (`rotuloEnElTelevisor`). El personal sigue viendo `name`; en la lista, debajo,
    sale «En la pantalla: Obstetricia».
  - Validación local con los mensajes del Backend: 40 caracteres y al menos una
    letra. Vacío lo quita (`null`). No sale en las ventanillas de admisión (400).
  - Aviso si el paciente vería dos iguales: el mismo nombre en cualquier servicio,
    o el mismo número en el mismo servicio (`consultorioQueSeConfunde`). No bloquea.
  - Con nombre en la pantalla no se pide el número ni cuenta como repetido.
  - Crear va en un solo `POST` con `number`, `roomId` y `screenName`.
  - Televisor: con `officeNumber: null` el nombre va tal cual. Antes se volvía a
    leer el número del nombre, y «Rayos X 2» habría salido como «IMÁGENES 2».
  - La ayuda de «Nombre» recomienda escribirlo igual que en la agenda, para que la
    carga no cree otro consultorio.
- [ ] T-07.16 Prueba de «Nombre en la pantalla» por el túnel (8 pasos de la guía).
  **Falta:** la contraseña de `admin`.

## Criterios de aceptación

1. Crear `PYM` da 201; ` pym ` otra vez muestra "Ya existe un programa…".
2. Crear `Pediatría` como especialidad en el mismo servicio da 201.
3. Renombrar, desactivar (queda atenuado al recargar) y reactivar.
4. Borrar el servicio con programas muestra "…tiene programas.".
5. Borrar programa y especialidad da 204; luego el servicio se puede borrar.
6. `npm run verify` en verde.
