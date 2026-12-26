# SPEC-78 — Periodo gratuito

Estado: hecha y probada en local (26-dic-2026); falta que el dueño la revise.
Pedido del dueño: 26-dic-2026, con captura. Vale como aprobación.
Contrato con el Backend: su SPEC-64 (`trialEndsOn`, `isTrial` y el estado `TRIAL`). Sin ella, crear un cliente falla.

## Problema

Al crear un cliente no se le podían dar 15 días o un mes gratis, y la institución no tenía cómo saber que está en
prueba.

## Reglas

1. En el paso «Plan» de «Nuevo cliente» hay un interruptor, **«Periodo gratuito», apagado**. Si no se enciende, no se
   da nada.
2. Al encenderlo se elige: 15 días, 1 mes u otra fecha. Cada opción dice hasta qué día va, contado desde que el
   cliente empieza.
3. Se cambia o se quita después en «Cambiar el plan», mientras no haya pagos. Ahí no sale «Pagado hasta»: sería la
   misma fecha en dos sitios.
4. El super administrador lo ve como «Periodo gratuito» en la lista (y en su filtro), la ficha, el Resumen y los datos
   de entrega. «Registrar pago» avisa que el primer pago cuenta desde que termina lo gratis.
5. La institución lo ve en tres sitios, sin precios:
   - una franja azul en Turnos en curso y en Mis sedes: hasta cuándo, cuántos días quedan y «Ver mi plan»;
   - «Gratis hasta el …» bajo el nombre del plan, en el menú;
   - su estado en «Mi plan».
6. Con 5 días o menos, la franja pasa a amarilla y lleva a «Escribir a soporte».

## Dónde está

`lib/plataforma/periodo-gratuito.ts`, `lib/plataforma/textos.ts`,
`components/plataforma/CampoDePeriodoGratuito.tsx`, `components/layout/AvisoDelPlan.tsx`,
`components/layout/AppShell.tsx`, `app/plataforma/clientes/`.

## Tareas

- [x] T-78.1 Interruptor y opciones al crear, y en «Cambiar el plan».
- [x] T-78.2 Estado en la lista, la ficha, el Resumen, los pagos y los datos de entrega.
- [x] T-78.3 Franja, menú y «Mi plan» de la institución.
- [x] T-78.4 Pruebas, build y navegador (1366 y 390) con super administrador y dueño, en una copia de la base.
- [ ] T-78.5 Que el dueño la revise.
