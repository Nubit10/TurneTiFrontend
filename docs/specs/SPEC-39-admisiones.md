# SPEC-39 — Admisiones (admisionista y portero)

Estado: en progreso (conectada; falta la prueba por el túnel con `admin`).
Origen: SPEC-36 del Backend («Admisiones: admisionista y portero»). Aquí es
SPEC-39 porque SPEC-36 ya es el modo de prueba (retirado).

Prioridad del dueño: que sea fácil. Lo usan porteros y admisionistas, muchas
veces en tableta. Una pantalla, una tarea; teclado y toque (≥ 48 px); en vivo
por el canal (sin relecturas por reloj); errores junto al campo sin perder lo
escrito; «Deshacer» en vez de «¿Seguro?»; cambios optimistas que respetan el
409.

## Qué

1. **Roles.** Se quita `OPERATOR`. Quedan `ADMIN` → ADMINISTRADOR,
   `ADMISSIONS` → ADMISIONISTA y `PORTER` → PORTERO
   (`lib/backend/adaptador-ingreso.ts`; un `OPERATOR` viejo entra como
   admisionista). Llaves nuevas: `admission-register` → `/operador/registrar`,
   `admissions` → `/operador/llamar`, acción `action:admissions-free-order`.
   El portero solo ve «Registrar persona».
2. **Contrato** `lib/contratos/admisiones.ts` y traducción pura
   `lib/admisiones/backend.ts` (persona, salas para registrar, opciones de
   puesto, escritorio, errores, puesto guardado, nombres) y
   `lib/usuarios/backend.ts` (usuarios, roles, cuerpo del alta/edición).
   Canal: `admissions.changed {type, roomIds}` → `admisiones.cambiadas`.
3. **Usuarios** (`/admin/usuarios`) contra `/api/users` y `/api/users/roles`:
   rol en tarjetas (Administrador / Admisionista / Portero), «¿Dónde opera?»
   con las salas, qué hace la admisionista con dos interruptores y opciones
   avanzadas; columna Sala; aviso de una vez «Los Operadores ahora son
   Admisionistas…».
4. **Salas y televisores**: «Puestos de admisión» en cada sala (chips, «+
   Puesto» con el número libre siguiente, renombrar, desactivar, quitar; los
   ocupados no se quitan) y «N esperando» junto al nombre.
5. **Registrar persona** (`/operador/registrar`, portero): Nombre y Apellido
   grandes, Enter-Enter, sala en tarjetas (una sola sala no se pregunta; se
   recuerda la última), aviso verde con «Deshacer» 8 s, repetido con [No]
   enfocado, «Mis registros de hoy» con Editar y Anular mientras esperan.
6. **Admisiones** (`/operador/llamar`, admisionista): elegir puesto (se
   recuerda en el equipo, «Cambiar puesto»), tarjeta azul claro con el nombre
   en grande, Repetir / Atendido / No se presentó, botón enorme «Llamar
   siguiente: {nombre}» (barra espaciadora), fila de la sala con «Sigue» y
   espera en color, «Llamar» por fila solo con orden libre, campanita suave
   opcional, «Registrar persona» plegable si puede registrar. `stale_screen`
   pinta la buena sin error (doble toque); puesto ocupado ofrece cambiar.
7. **Televisor**: la casilla con `roomId` es de admisión: nombre en grande y
   «Admisiones · Puesto 1» debajo, a lo ancho de la fila. El servidor ya
   filtra por sala.

Muestra sin Backend (solo desarrollo): `/muestra-admisiones?vista=llamar|
registrar|usuarios|salas` (`&libre=1` = orden libre) y
`/pantalla/muestra?n=4&admision=2`.

## Tareas

- T-39.1 Roles, llaves y menú. Hecha.
- T-39.2 Contrato, traducción y canal (14 pruebas). Hecha.
- T-39.3 Usuarios y puestos de las salas. Hecha.
- T-39.4 Registrar persona. Hecha (vista en la muestra).
- T-39.5 Admisiones: llamar. Hecha (vista en la muestra).
- T-39.6 Televisor. Hecha (vista en `/pantalla/muestra`).
- T-39.7 Prueba por el túnel (pasos 1-5 de la guía del Backend: salas,
  puestos y usuarios; portero con Enter-Enter, repetido y Deshacer;
  admisionista llama y solo el TV de la sala A lo dice; doble toque sin
  error; «cualquier orden» llama a la tercera; portero sin otras secciones y
  Admisiones fuera de Ventanilla). **Bloqueada:** falta la contraseña de
  `admin`.

## Decisiones abiertas

- D-1: los nombres de campos de `/api/users` (`fullName`, `username`,
  `role`, `area`, `isActive`, `createdAt`, `sections`, `roomId`/`room`) se
  tomaron de la respuesta del login; la guía no trae el ejemplo. La lectura
  acepta también `name`/`nombre`. Confirmar en la prueba por el túnel.
