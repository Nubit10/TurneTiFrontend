# SPEC-70 — El dueño fija el horario del soporte

Estado: hecha y probada en local (25-dic-2026); falta un aviso en un celular real (necesita HTTPS).
Pedido del dueño: 25-dic-2026. Alcance: `/plataforma/soporte`, `/soporte` y `/medico/soporte`.
Contrato con el Backend: cambia; necesita su SPEC-58.

## Problema

El horario de atención de los tickets estaba escrito en el código del Backend (lunes a viernes, 8 a 12 y
2 a 6, sin festivos). El dueño quiere decidir hasta qué hora se atiende y qué días se cierra, y recibir
siempre un aviso cuando una institución abre un ticket.

## Hallazgos

- Las pantallas ya pintaban el horario que manda el Backend (`schedule`): no había horas escritas aquí.
- El aviso por cada ticket nuevo ya existía, en la página y con Web Push. Lo que le faltaba (reintentos,
  espera con el equipo apagado y sonido fuera de horario) es del Backend.

## Propuesta

1. **Botón «Horario»** en la bandeja del dueño, al lado de «Avisos» (`VentanaDelHorario.tsx`):
   - **Cada semana:** cada día abierto o cerrado, con hasta 3 tramos de horas, y copiar las horas de un
     día a los demás abiertos. Cerrar un día no borra sus horas.
   - **Días especiales:** un día o varios, cerrados o con otras horas, con un motivo que ven las
     instituciones. Mandan sobre la semana y los festivos.
   - **Cerrar en festivos** de Colombia y **Avisos con sonido a toda hora**.
   - Se guarda todo junto y rige en el acto. Un día especial a medio agregar también se guarda.
2. **Lo que ven las instituciones:** «Hoy no atendemos (Navidad). Volvemos el lunes 28…» y, desde 15 días
   antes, el próximo cierre. La bandeja del dueño dice lo mismo en su franja.
3. La edición y sus avisos de error van en `lib/soporte/horario.ts`, sin React; el Backend revisa otra vez.

No cambia: los tickets sin prioridad quedan en pausa fuera de horario, y los de prioridad siguen.

## Contrato

- `GET` y `PUT /api/platform/support/hours`: `week`, `closedOnHolidays`, `specialDays`, `ringOffHours`;
  responde además `schedule`.
- `schedule` gana `closure` (`{ note }` o `null`) y `upcoming` (texto o `null`).

## Tareas

- [x] T-70.1 Contrato, rutas y textos del horario.
- [x] T-70.2 Ventana «Horario» y franja de la bandeja.
- [x] T-70.3 Aviso del cierre en las pantallas de quien pide ayuda.
- [x] T-70.4 Pruebas y recorrido en el navegador, en PC y celular.
- [ ] T-70.5 Un aviso real en el celular del dueño, con HTTPS (va con T-66.9).

## Criterios de aceptación

1. Cambiar la hora de cierre o cerrar hoy se ve en la bandeja al guardar, y en la institución al abrir
   Soporte o en un minuto.
2. Horas cruzadas, fechas repetidas o una semana sin días se dicen antes de enviar.
3. Cada ticket nuevo le llega al dueño, también fuera de horario.
4. `npm run verify` en verde.

## Resultado

Recorrido en Chrome contra el Backend real: cambiar la hora de cierre, cerrar hoy con motivo, otras horas,
copiar y cancelar. Chat entre el portero (celular) y el dueño con foto, prioridad, pausa y cierre. Con los
avisos activados, Chrome mostró cada ticket nuevo en menos de un segundo. La fecha salía cortada en el
formulario del día especial: «Desde» y «Hasta» van una debajo de la otra. 1523 pruebas y build.

## Fuera de alcance

Horarios por cliente o por plan, y avisos por correo o WhatsApp.

## Riesgos

El aviso con Turnetix cerrado depende de que el dueño lo active en cada equipo, y en el celular necesita
HTTPS. En iPhone, además, «Agregar a pantalla de inicio».
