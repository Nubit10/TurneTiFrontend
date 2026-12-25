# SPEC-71 — El chat del soporte en vivo: escribiendo, en línea y saludo

Estado: hecha y probada en local (25-dic-2026).
Pedido del dueño: 25-dic-2026. Alcance: `/plataforma/soporte`, `/soporte` y `/medico/soporte`.
Contrato con el Backend: cambia; necesita su SPEC-59.

## Problema

En el chat no se sabía si había alguien del otro lado. El dueño pidió ver cuándo la otra persona está
escribiendo, cuándo está en línea, y que quien escribe reciba un saludo corto y formal según la hora.

## Propuesta

1. **Escribiendo**, en los dos sentidos: «Escribiendo…» en la cabecera y en la fila del ticket, y una burbuja
   con tres puntos que se mueven, donde va a salir el mensaje. Se quita al llegar el mensaje o a los
   6 segundos sin escribir. Con «reducir movimiento», los puntos quedan quietos.
2. **En línea:** un punto verde junto al nombre de la otra persona. En la institución se ve «Soporte
   Turnetix · En línea»; el dueño ve lo mismo de quien pidió ayuda. Si no está, el dueño lee «No está en el
   chat»; a la institución no se le dice nada: para eso está el horario.
3. **Saludo automático**, que manda el Backend: «Hola, buenas tardes. Gracias por escribirnos. En un momento
   uno de nuestros ingenieros te responde.» Lleva «Respuesta automática» al lado de la hora.
4. Mientras se escribe se avisa cada 3 segundos como mucho, y solo si la otra persona está en línea. El
   texto que se está escribiendo nunca sale del equipo hasta enviarlo.

## Contrato

- `POST …/support/tickets/:id/typing` en las tres puertas (204).
- El detalle del ticket gana `other: { person, online }`; cada mensaje, `automatic`.
- Por los canales en vivo: `support.typing { ticketId, person }` y `support.presence { person, online }`. No
  hacen releer nada: solo mueven lo que está a la vista.

## Tareas

- [x] T-71.1 Señales del canal y contrato.
- [x] T-71.2 «Escribiendo…» y «En línea» en el chat y en las listas.
- [x] T-71.3 Saludo marcado como respuesta automática.
- [x] T-71.4 Pruebas y recorrido en el navegador con tres personas a la vez, en PC y celular.

## Criterios de aceptación

1. Lo que escribe una persona se ve en el chat de la otra en menos de un segundo, y se quita solo.
2. Al cerrar el navegador, «En línea» se apaga a los 10 segundos; recargar no lo apaga.
3. El saludo sale una vez al abrir el ticket y no cuenta como mensaje sin leer.
4. `npm run verify` en verde.

## Resultado

Recorrido en Chrome con el dueño y una admisionista en PC y un médico en un celular, los tres a la vez,
contra una copia de la base. Sin errores en la consola. 1527 pruebas y build.

## Fuera de alcance

«Visto» en cada mensaje, y cambiar el texto del saludo desde el panel.
