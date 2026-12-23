# SPEC-64 — Cuatro voces para elegir

Estado: hecha y probada en local (23-dic-2026); falta que el dueño oiga las voces. Alcance:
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

El audio listo desde la llegada es del Backend: el televisor lo pide igual que antes.

## Tareas

- [x] T-64.1 Contrato y traducción (`lib/contratos/voz-del-llamado.ts`, `lib/voz/backend.ts`).
- [x] T-64.2 Apartado «Voz», resumen y vista previa.
- [x] T-64.3 Pruebas y navegador: las cuatro se eligen y se oyen (cerca de 0,8 s cada una).
- [ ] T-64.4 Que el dueño oiga las voces y diga si quedan esas.

## Fuera de alcance

La «Simulación» sigue con la voz del navegador.
