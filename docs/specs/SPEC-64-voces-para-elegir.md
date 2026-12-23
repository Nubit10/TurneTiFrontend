# SPEC-64 — Cuatro voces para elegir y velocidad con números

Estado: hecha y probada en local (23-dic-2026); falta que el dueño oiga al Mateo nuevo. Alcance:
Ajustes → Sala de espera → Sonido y voz → Voz. Necesita la SPEC-53 del Backend, hecha el mismo día.

## Problema

El dueño quiere que cada institución elija la voz que anuncia los turnos: «dame dos de hombres y
dos de mujeres… que se entienda… que la voz sea fina». Solo se podía elegir femenina o masculina, y
probarla en la misma pantalla de Turnetix.

## Qué se hace

1. Si el servidor ofrece voces (`serverVoice.speakers`), el apartado «Voz» las muestra con su
   nombre y cómo suenan: Sofía, Elena, Mateo y Andrés. Al tocar una se oye. Si no, siguen «Voz
   femenina» y «Voz masculina».
2. Dice que son voces generadas por computador (lo pide la licencia del motor).
3. El resumen y la vista previa dicen el nombre de la voz.
4. La elegida se manda en `speaker`, con su `gender`. Sin elegir no se manda: suena la primera del
   género guardado, y un Backend anterior no rechaza el campo.
5. **La velocidad se ve y se pone con su número** (pedido del dueño: «que no diga muy rápida, lenta,
   normal… que tú puedas ir configurando 0,9, 0,8, 0,7»). Barra de centésima en centésima, «−» y «+»
   de 0,01, y cada décima a un toque. Al parar de moverla suena una sola vez.
6. **Va de 0,70 a 1,50.** Más lento las voces repiten palabras y más rápido se comen el final
   (medido en la SPEC-53 del Backend). Lo guardado con los límites de antes pasa al más cercano.

El audio listo desde la llegada es del Backend: el televisor lo pide igual que antes.

## Tareas

- [x] T-64.1 Contrato y traducción (`lib/contratos/voz-del-llamado.ts`, `lib/voz/backend.ts`).
- [x] T-64.2 Apartado «Voz», resumen y vista previa.
- [x] T-64.3 Pruebas y navegador: las cuatro se eligen y se oyen (cerca de 0,8 s cada una).
- [x] T-64.5 Velocidad con números (`VelocidadDeLaVoz`, `lib/voz/que-suena.ts`).
- [ ] T-64.4 El dueño aprobó que las voces suenan limpias; falta que oiga al Mateo nuevo.

## Fuera de alcance

La «Simulación» sigue con la voz del navegador.
