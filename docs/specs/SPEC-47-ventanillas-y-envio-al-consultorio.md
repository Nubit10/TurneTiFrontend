# SPEC-47 — Ventanillas de admisiones y envío al consultorio

Estado: en progreso (21-dic-2026). Origen: SPEC-41 del Backend (el número no
coincide: aquí SPEC-41 es la vinculación del televisor).
Alcance: Admisiones (portero y admisionista), Usuarios, Televisores,
consultorio del médico y los nombres de esas pantallas.
Contrato con el Backend: cambia y ya está publicado (ver "Contrato").

## Problema

- La admisionista atiende a una persona y no puede pasarla a un médico: la
  persona vuelve a dar su nombre en el consultorio.
- El portero elige la sala a mano, sin saber cuál está menos llena.
- Un televisor no puede mostrar solo admisiones ni solo consultorios.
- «Puesto», «Sala» y «Ventanilla» nombran cosas parecidas y confunden.

## Propuesta

1. **Palabras.** «Puesto» de admisión → **Ventanilla**. «Sala» en la pantalla
   del portero → **Módulo de admisiones**. La pantalla «Ventanilla» (SPEC-32)
   → **Turnos por servicio**. Los campos y rutas de la API no cambian, ni los
   nombres internos del código (`puesto`).
2. **Televisores.** «Qué muestra» son dos interruptores, Consultorios y
   Admisiones. No se pueden apagar los dos. Apagar y encender Consultorios
   recuerda la opción que había.
3. **Usuarios.** La admisionista tiene «Consultorios a los que envía», sin
   puestos de admisión ni servicios por orden de llegada.
4. **Portero.** El módulo sugerido por el Backend llega elegido. Si el portero
   no lo toca, no se manda `roomId`.
5. **Ventanilla.** Con la persona abierta: una tarjeta por médico; un toque la
   envía y la cierra. «Cambiar destino», «Atendidos hace poco» y «Registrar y
   enviar». La pantalla relee cada 60 s: así el Backend sabe que atiende.
6. **Consultorio.** Las enviadas salen en su propia sección, «Enviadas por
   admisiones», junto a «Pacientes de hoy», con la etiqueta «De admisiones» y
   los mismos botones. Sin enviadas, la sección no sale. La fila es una sola:
   el número y «Sigue» cuentan a todos.

Con consultorios asignados, «Llamar siguiente» sale cuando no hay nadie
abierto: así no se cierra a una persona sin decir a dónde va. Sin consultorios
asignados funciona como antes.

Decisión del dueño (21-dic-2026): no se muestran códigos ni números de turno.
Por eso las pantallas nuevas dicen el nombre y el lugar, y **no** «Turno 5»,
aunque el contrato traiga `label` y `referral.label`.

No cambia: la app del televisor, el orden de llamado, Entregar turno.

## Contrato

`lib/contratos/admisiones.ts`, `salas.ts` y `consultorio-del-medico.ts`.

- `RoomScreen`: `show` suma `'none'`; nuevo `showAdmissions`. Van en crear,
  vincular y editar. Los dos apagados → 400.
- `GET /users/roles`: `usesReferralOffices`. Usuarios: `referralOffices` y
  `referralOfficeIds` (lista completa; sin él, se conserva).
- `GET /admissions/rooms`: `desksInUse`, `suggested`.
  `POST /admissions/tickets`: `roomId` opcional.
- `GET /admissions/desk`: `recent`. Cada persona trae `referral`.
- `GET /admissions/destinations`, `POST /admissions/tickets/:id/refer`,
  `POST /admissions/direct`. Errores 409: `doctor_not_here`
  (`confirmNotHere`), `already_waiting` y `has_appointment`
  (`confirmDuplicate`). Los dos permisos se mandan juntos si hizo falta
  confirmar las dos cosas.
- `GET /doctor/desk`: `fromAdmissions` en cada turno y lista `referred`.

## Tareas

- [x] T-47.1 Contratos, lógica pura y pruebas.
- [x] T-47.2 Televisores: consultorios, admisiones o ambos.
- [x] T-47.3 Usuarios: consultorios a los que envía.
- [x] T-47.4 Portero: módulo sugerido.
- [x] T-47.5 Ventanilla: enviar, cambiar destino, registrar y enviar.
- [x] T-47.6 Consultorio del médico: enviadas por admisiones.
- [x] T-47.7 Palabras en toda la app.
- [ ] T-47.8 Prueba por el túnel (falta la contraseña de `admin`).

## Criterios de aceptación

1. Tres televisores: solo consultorios, solo admisiones y los dos. No deja
   apagar ambos.
2. El portero registra sin tocar el módulo y la persona va al sugerido.
3. La admisionista toca un consultorio y la persona aparece en la fila de ese
   médico con «De admisiones». Nadie reescribe el nombre.
4. Desde «Atendidos hace poco» se cambia el destino hasta que el médico llama.
5. Con la fila vacía, «Registrar y enviar» la pone directo en la fila.
6. No queda «puesto» de admisión en ningún texto visible.
7. `npm run verify` en verde.

## Verificación

Visto con datos de prueba en `/muestra-admisiones` (`vista=llamar`,
`registrar`, `usuarios`, `salas`; `&destinos=0` o `12`),
`/muestra-televisores`, `/muestra-consultorio`, `/muestra-ventanilla` y
`/pantalla/muestra?admision=2`. Falta con el Backend real (T-47.8).

## Fuera de alcance

Quitar los códigos que ya se muestran (espera la fase 1 del Backend,
`docs/backend/prompt-quitar-codigo-de-turno.md`) y la APK del televisor.
