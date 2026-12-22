# Rutas del monolito en el Frontend (T-03.2)

Revisión del 9-dic-2026 contra el Swagger del Backend (`/api/docs-json`).
El Backend solo tiene rutas en inglés por recurso; las de abajo, en español,
son del sistema viejo y responden 404.

## Ya cambiadas

| Antes (monolito) | Ahora (Backend) | Dónde |
| --- | --- | --- |
| `/api/profesionales/pines` | `GET /api/professional-pins` | PIN de médicos |
| `/api/profesionales/:id/pin` | `POST/PUT/PATCH/DELETE /api/professionals/:id/pin` | PIN de médicos |
| `/api/turnos/modulos?todos=1` | `GET /api/offices?all=true` | Consultorios |
| `/api/turnos/modulos` (crear/editar) | `POST /api/offices`, `PATCH /api/offices/:id` | Consultorios |
| `/api/marca`, `/api/marca/logo` | `/api/brand`, `/api/brand/logo`, `/api/screens/brand`, `/api/brand/logo/:code` | Logo (SPEC-29) |
| `/api/turnos/servicios` | `GET /api/services` | Turnos en curso, Operador, Reportes, Historial, Abreviaturas |
| `/api/turnos/modulos` (lista) | `GET /api/offices` | Turnos en curso, Operador, Reportes, Historial |
| `/api/turnos/profesionales?todos=1` / `?fecha=` | `GET /api/professionals?all=true` / `?date=` | Turnos en curso, Reportes, Historial |
| `/api/turnos/programas`, `/api/turnos/especialidades` | `GET /api/programs`, `GET /api/specialties` | Abreviaturas |
| `/api/turnos/catalogo/nombres` | Los inactivos de `services|offices|professionals?all=true` | Nombres de turnos viejos |

## Con equivalente, falta cambiarlas

| Antes | Equivalente probable | Dónde |
| --- | --- | --- |
| `/api/usuarios`, `/api/usuarios/:id` | `GET/POST /api/users`, `GET/PATCH /api/users/:id` | Usuarios |
| `/api/cuenta/contrasena` | `PATCH /api/auth/password` (choca con Auth.js en `/api/auth/*`: hace falta un camino aparte en `proxy.ts`) | Mi cuenta |
| `/api/turnos/agenda` (crear), `/api/turnos/agenda/:id` (cancelar) | `POST /api/appointments`, `POST /api/appointments/:id/cancel` | Citas |
| `/api/turnos/agenda/medicos-destino`, `/api/turnos/citas/:id/profesional` | `GET /api/appointments/target-professionals`, `POST /api/appointments/:id/change-professional` | Cambiar profesional |
| `/api/turnos/configuracion` (servidor) | `GET /api/settings` | `lib/backend/configuracion.ts` |

## Sin equivalente: preguntar al dueño

> 21-dic-2026 (SPEC-49): ya ninguna pantalla del menú llama rutas del monolito.
> Historial, Reportes, Estadísticas, actividad y ocupación van a rutas del
> Backend. Siguen sin equivalente unificar consultorios y la red del hospital
> (`docs/backend/prompt-lo-que-falta.md`); lo demás es de pantallas retiradas.

| Ruta | Para qué |
| --- | --- |
| `/api/turnos/pendientes`, `/ventanilla`, `/llamar-siguiente`, `/:id/repetir`, `/:id/:accion` | Ventanilla del operador (el Backend solo tiene la del médico, `/api/doctor/*`) |
| `/api/turnos/estadisticas` | Estadísticas |
| `/api/turnos/historial`, `/api/turnos/historico` | Historial, Reportes, Histórico en Turnos en curso |
| `/api/turnos/catalogo/actividad` | "Con agenda / Sin agenda" en Consultorios |
| `/api/turnos/modulos/ocupacion`, `/api/turnos/modulos/unificar` | Ocupación y unificar consultorios |
| `/api/turnos/simulacion`, `/api/consultorio/llamar-siguiente` | Pruebas (simulación) |
| `/api/fondos` | Galería de fondos de la cartelera (`/settings/board` guarda la URL, no la galería) |
| `/api/pantallas/demostracion` | Pantallas de demostración |
| `/api/seguridad/red-del-hospital` | Red del hospital |
| `/api/version` | Aviso de versión (lo responde el propio proxy) |
| `/api/turnos/stream`, `/api/pantallas/stream`, `/api/consultorio/stream` | Canal viejo; las pantallas ya usan `/api/realtime/stream`, `/api/screens/stream`, `/api/doctor/stream` |
