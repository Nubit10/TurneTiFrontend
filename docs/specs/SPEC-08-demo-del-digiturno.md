# SPEC-08 — Demo interactiva del digiturno

Estado: en progreso (6-dic-2026). Alcance: página pública `/demo`
(`app/demo/page.tsx`), `components/inicio/SeccionDemo.tsx`,
`components/inicio/PasoAPasoDelTurno.tsx`, `lib/demo-digiturno/`. Contrato con el Backend: sin cambios.

## Problema

La página de inicio explica el llamado de pacientes, pero el visitante no
puede verlo funcionar. Para entenderlo hay que pedir una demostración.

## Propuesta

1. Nuevo enlace "Demo" en el menú público (cabecera y menú de celular),
   entre Servicios y Contáctanos, que abre la página aparte `/demo` (pedido
   del dueño, 6-dic-2026). Las páginas públicas comparten
   `components/inicio/MarcoPublico.tsx`.
2. La sección tiene dos partes, todas dibujadas en HTML:
   - **Pantalla de la sala de espera (televisor):** logo, "Digiturno – Sala
     de espera", hora en vivo, el paciente llamado en grande con su
     consultorio, y "Llamados recientes" (los tres últimos, con la hora).
   - **Panel del operador:** cola de 5 pacientes de ejemplo (nombre,
     consultorio, estado), el paciente seleccionado, y los botones "Llamar
     paciente", "Rellamar" y "Completar".
3. Al llamar, la pantalla se actualiza al instante (animación) y suena el
   llamado: campanita y luego la voz del navegador diciendo el nombre y el
   consultorio, con la misma frase del hospital ("María José Pérez,
   consultorio número 2"). La voz se elige con `vozParaHablar`
   (`lib/turnos/voz-del-navegador.ts`): español, acento latino primero, voz
   de mujer. Si el equipo no tiene voz en español, suena solo la campana y la
   sección lo dice.
4. Botones de arriba:
   - "Iniciar recorrido guiado": llama solo a cada paciente en espera, uno
     cada pocos segundos, y explica cada paso. Se detiene al terminar o al
     tocar el panel.
   - "Silenciar" / "Activar sonido".
   - "Reiniciar" cuando ya no queda nadie en espera.
5. Debajo de la demo, "¿Cómo funciona el digiturno?" paso a paso: admisión,
   espera sentado, el profesional lo llama, la sala lo ve y lo oye, pasa y lo
   atienden. Luego cómo se conectan los equipos (servidor Turnetix →
   admisiones, consultorios, televisores) y el botón de WhatsApp.
6. Todo ocurre en el navegador: no llama al Backend ni guarda nada. Los
   nombres son ficticios.

No cambia: login, rutas protegidas, `proxy.ts`, pantallas del hospital.

## Tareas

- [x] T-08.1 Lógica pura de la demo (`lib/demo-digiturno/`) con pruebas.
- [x] T-08.2 Página `/demo`, enlace en el menú y paso a paso.
- [ ] T-08.3 Que el dueño la pruebe con sonido en el equipo de la sala.

## Criterios de aceptación

1. "Demo" aparece en el menú y abre `/demo`, con el paso a paso debajo.
2. "Llamar paciente" muestra en la pantalla el nombre y el consultorio del
   seleccionado, lo pasa a "Llamado" y lo agrega a "Llamados recientes".
3. Con sonido y voz en español, se oye la campana y el nombre con el
   consultorio; "Silenciar" lo apaga.
4. El recorrido guiado llama a los 5 pacientes solo.
5. `npm run verify` en verde.

## Fuera de alcance

Conectar la demo al Backend, varios televisores, citas y admisiones.
