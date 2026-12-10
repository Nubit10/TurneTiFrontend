# SPEC-12 — Mejora de la demo (`/demo`)

Estado: en progreso (7-dic-2026). Alcance: `/demo`
(`components/inicio/SeccionDemo.tsx`, `components/inicio/PasoAPasoDelTurno.tsx`,
`lib/demo-digiturno/demo.ts`, `tests/demo-digiturno.test.mjs`).
Contrato con el Backend: sin cambios. Continúa SPEC-08.

## Problema

Prueba de usabilidad hecha el 7-dic-2026 en 1366x860, como visitante nuevo:

1. **No se ve el efecto del llamado.** El televisor está arriba y el panel
   abajo: al tocar "Llamar paciente" el televisor queda fuera de la pantalla.
   Solo se nota que el botón se apaga. Es lo más importante de la demo.
2. **Demasiados clics para seguir.** Después de llamar hay que tocar
   "Completar" y luego "Llamar" otra vez. En el sistema real el médico toca
   "Llamar siguiente".
3. **No muestra que Turnetix sirve para otras áreas.** El dueño quiere que
   quede claro que se adapta: un televisor para toma de exámenes, otro para
   entrega de resultados, etc. (7-dic-2026).
4. **No dice qué hacer.** El visitante no sabe por dónde empezar.
5. El aviso "Este navegador no tiene una voz en español" sale antes de que el
   visitante toque nada.
6. El cierre (botón verde de WhatsApp) tiene otro estilo que el resto del sitio.

## Propuesta

1. **Televisor y panel lado a lado** desde 1280 px (el televisor a la
   izquierda, el panel a la derecha), así llamar y ver ocurren en la misma
   vista. En pantallas menores van uno sobre otro y el panel muestra "Ahora
   en pantalla" con el último llamado, para que el efecto se vea siempre.
2. **"Llamar siguiente"** como botón principal: termina al que está en
   pantalla y llama al siguiente en espera. Si el visitante elige un paciente
   de la fila, el botón dice "Llamar a <nombre>". Quedan "Repetir llamado" y
   "Atendido". Lógica pura nueva: `llamarSiguiente`.
3. **Áreas**: pestañas "Consulta externa", "Toma de exámenes" y "Entrega de
   resultados". Cada una tiene su fila, su lugar ("Consultorio", "Sala",
   "Ventanilla") y su televisor. La voz dice el lugar del área ("…, ventanilla
   número 1"). Debajo: "Cada área de tu institución puede tener su propio
   televisor y su propia fila". Es real: el sistema tiene servicios y grupos
   de televisores.
4. **Tres pasos arriba**: "Elige un área · Toca Llamar siguiente · Mira y
   escucha la sala".
5. El aviso de voz sale solo después del primer llamado.
6. Cierre con `BandaDeContacto` (SPEC-11) y enlace a Planes.

Qué NO cambia: recorrido guiado, silenciar, voz y campana, "¿Cómo se conectan
los equipos?", pacientes ficticios, nada se guarda.

## Tareas

- [x] T-12.1 Spec.
- [x] T-12.2 Lógica: áreas y `llamarSiguiente`, con pruebas.
- [x] T-12.3 Pantalla: puntos 1-6.

## Criterios de aceptación

1. En 1366x860, al tocar "Llamar siguiente" el televisor que cambia está a la
   vista.
2. Un solo clic llama al siguiente paciente.
3. Las tres áreas cambian la fila, el lugar y la frase de la voz.
4. Sin desbordes en 375 px.
5. `npm run verify` en verde.

## Para después (planes y servicios)

El dueño quiere dejar claro en Planes/Servicios que los módulos se arman a la
medida: televisor para exámenes, entrega de resultados, etc. Se hace en la
siguiente spec, después de la demo.
