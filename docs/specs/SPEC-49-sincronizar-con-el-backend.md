# SPEC-49 — El Frontend usa todo lo que tiene el Backend

Estado: hecha y probada en local (21-dic-2026; faltan D-2 y la prueba por el túnel; el dueño pidió por escrito "sincronizar el
frontEnd con el backEnd, que realmente utilice todas las funcionalidades").
Alcance: Citas, Mi cuenta, Turnos en curso, Servicios, Consultorios, Ajustes,
Usuarios, menú y una pantalla nueva, Negocios.
Contrato con el Backend: sin cambios. Todo sale de rutas que ya existen.

## Problema

Se compararon las 140 rutas del Swagger del Backend con lo que pide el
Frontend. Quedaban pantallas del menú que llamaban rutas del monolito (404) y
funciones del Backend sin pantalla.

## Hallazgos

Rutas viejas en pantallas que sí se abren (respondían 404):

| Pantalla | Ruta vieja | Ruta del Backend |
| --- | --- | --- |
| Citas: agendar | `POST /api/turnos/agenda` | `POST /api/appointments` |
| Citas: cancelar | `DELETE /api/turnos/agenda/:id` | `POST /api/appointments/:id/cancel` |
| Citas: cambiar profesional | `/api/turnos/agenda/medicos-destino`, `/api/turnos/citas/:id/profesional` | `GET /api/appointments/target-professionals`, `POST /api/appointments/:id/change-professional` |
| Mi cuenta | `/api/cuenta/contrasena` | `PATCH /api/auth/password`, `PATCH /api/users/:id` |
| Turnos en curso | `/api/turnos/historico` | `GET /api/reports/tickets` (hoy) |
| Páginas con jornadas | `/api/turnos/configuracion` | `GET /api/settings` |
| Servicios y Consultorios: "Hoy" | `/api/turnos/catalogo/actividad`, `/api/turnos/modulos/ocupacion` | `GET /api/professionals?date=` + `/shifts-today` |

Funciones del Backend sin usar:

- `PATCH /api/appointments/:id/reschedule`: mover una cita de día u hora.
- `/api/businesses`: el super administrador entraba con el menú de un
  administrador y todo le respondía 403.
- Nueve llaves de sección sin traducir (`arrivals`, `open-screen`, `users`,
  `tickets`, `professional-pins`, `screens`, `blocked-devices`,
  `integrations`, `action:manage-pins`). Efectos: quien las tenía en su lista
  no veía la pantalla; marcarlas en Usuarios daba 400; y **editar a una
  admisionista le quitaba "Registro de llegada" y "Abrir pantalla"** sin avisar.
- `business.name` del ingreso: la barra lateral decía "ESE Hospital San Rafael
  de Chinu" en todos los negocios.
- `originalStartsAt`: la hora original de una cita movida no se leía.

## Propuesta

1. Cambiar las rutas viejas por las de la tabla.
2. "Cambiar fecha u hora" en el detalle de una cita programada.
3. Pantalla `/plataforma/negocios` y rol `PLATAFORMA` (`SUPER_ADMIN`): listar,
   crear con su primer administrador, renombrar, apagar. La zona horaria no se
   ofrece: el Frontend pinta todas las horas en la de Colombia.
4. Traducir las nueve llaves.
5. El nombre del negocio sale de la sesión.
6. Quitar de la vista lo que el Backend no tiene: "Unificar consultorios" y
   "Red del hospital".
7. Una prueba que falla si el código pide una ruta que el Backend no tiene.

No cambia: el contrato, el televisor, el consultorio del médico ni Admisiones.

## Decisiones

- D-1 (resuelta): "Hoy" en Servicios y Consultorios dice cuántos médicos
  atienden y en qué jornada, en vez de cuántas citas. Contar citas obligaba a
  bajar los datos de todos los pacientes del día a una pantalla que no los usa.
- D-3 (resuelta, el dueño, 22-dic-2026): "Unificar consultorios" y "Red del
  hospital" se descartan: eran del sistema viejo, que ya no se usa. Se borró su código.
- D-2 (resuelta, el dueño, 22-dic-2026): el nombre del negocio en el televisor y
  "Turnos en curso" sin Reportes se hicieron: SPEC-51 aquí, SPEC-45 en el Backend.

## Tareas

- [x] T-49.1 Llaves de sección y nombre del negocio
- [x] T-49.2 Citas: agendar, cancelar, cambiar profesional, cambiar fecha u hora
- [x] T-49.3 Mi cuenta
- [x] T-49.4 Turnos en curso y configuración
- [x] T-49.5 "Hoy" y "Médico en la jornada"
- [x] T-49.6 Negocios
- [x] T-49.7 Quitar de la vista lo que no tiene Backend
- [x] T-49.8 Prueba de rutas contra el Backend
- [x] T-49.9 Probar en vivo contra la API
- [x] T-49.10 Segunda comparación (22-dic-2026): lista de usuarios completa, `.env.example` y puerto 3010

## Criterios de aceptación

1. Ninguna pantalla del menú pide una ruta que responda 404.
2. Agendar, mover, cancelar y cambiar de profesional quedan guardados.
3. Editar una admisionista conserva sus secciones.
4. El super administrador entra a Negocios y no ve nada más.
5. `npm run verify` en verde.

## Resultado (21-dic-2026)

- `npm run lint`, `typecheck` y `build` en verde; 1341 pruebas. La de velocidad
  de `tests/tiempo-calendario.test.mjs` (30.000 citas en menos de 500 ms) falla
  en este equipo cuando corre la suite entera en paralelo y pasa sola o con
  `npm test -- --test-concurrency=2`.
- Probado en el navegador con el build de producción contra el Backend de la
  **fase 2** (SPEC-42), en el puerto 3011 y con una copia de la base, ya borrada:
  - Las pantallas del menú del administrador, la admisionista, el portero y el
    super administrador: ningún 404. Los únicos 403: Reportes en "Turnos en
    curso" (se avisa) y `/api/rooms` en Consultorios sin ser administrador (el
    campo Sala no sale).
  - Agendar, mover, choque de hora (el mensaje sale en la ventana), cambiar de
    profesional y cancelar.
  - Cambiar el usuario (la sesión se actualiza sola) y la contraseña (mala: 400;
    buena: vuelve al ingreso con el aviso).
  - Negocios: crear, usuario repetido, renombrar y apagar.
  - Televisor vinculado con código, médico con PIN, llamado en vivo en el
    televisor y cierre.
- Sin probar: el túnel (3010, fase 1), el televisor físico, la voz y el PDF de
  Reportes con el nombre del negocio.

## Segunda comparación (22-dic-2026, T-49.10)

Contra el código del Backend con la fase 2 y su SPEC-44 (puerto 3011, copia de la
base ya borrada), a través del Frontend compilado:

- Corregido: **la lista de usuarios se cortaba en 50** (`GET /users` pagina). Con
  81 usuarios, en Usuarios y al asignar ventanillas solo salían 50. Ahora
  `lib/api/usuarios-del-backend.ts` los pide todos.
- Corregido: `pedirProgramas` y `pedirEspecialidades` aceptaban un `all` que el
  Backend rechaza con 400. Ninguna pantalla lo usaba.
- Repuesto `.env.example` (se había borrado) y la dirección de fábrica del Backend
  pasa del puerto 3001 al 3010.
- Borrado el código de "Unificar consultorios" y "Red del hospital" (D-3) y su prueba.
- Rutas, eventos en vivo y secciones coinciden. Sin usar a propósito: las de
  sistemas externos (`/v1/integration/*`) y `walk-in-tickets` (SPEC-50).
- Lint, build y 1332 pruebas en verde (12 menos: las de lo borrado). Jornada completa en vivo: cita, llegada,
  PIN, llamado en el televisor, cierre, portero, admisionista y envío al médico.
- Sin probar: el 3010 (sigue en la fase 1), el televisor físico y subir archivos.

## Fuera de alcance

Las pantallas retiradas del menú (`/operador`, Histórico, Simulación,
demostración): nadie puede abrirlas. Siguen en el código, sin conectar.
