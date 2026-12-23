# SPEC-63 — La cartelera del 1 al 10 y sin huecos

Estado: hecha y probada en local (23-dic-2026); falta que el Backend cambie el orden de la
cartelera liviana (T-63.6). Alcance: `/pantalla`, `/tv`, las vistas previas y la Simulación.
Pedido del dueño, con una captura de la Simulación.

## Problema

- «Siempre 1, 2, 3, 4… 10. Si uno no está activo, 1, 2, 3, 5; y si llaman en el 4, en su
  posición. Si no, se van a perder los pacientes.» La cartelera ordenaba por el nombre del
  servicio y después por el número: Odontología 5 salía detrás de Consulta externa 9.
- «Cuando hay 3 o 4 no se ven bien los nombres. No quiero espacios muy grandes.» Medido en
  1920×1080 con nombres de la sala: con 1 turno se usaba el 38 % del alto; con 4 y 5 el
  nombre bajaba a 54 y 42 px porque solo se partía en dos líneas; con un número impar
  quedaba un hueco en la segunda columna.

## Qué se hace

1. **Manda el número de la puerta**, sea del servicio que sea (`filasDeCartelera`,
   `lib/turnos/pantalla-tv.ts`). Con el mismo número, el orden de antes (servicio, médico). Al
   final, los que no tienen número («Obstetricia») por nombre, y luego las ventanillas de
   admisiones. Un «Nombre en la pantalla» como «Consultorio 4B» sigue siendo el 4; «Rayos X 2»
   no es el 2.
2. **Como una lista** (segunda vuelta, el dueño: «que cuando aparezca uno, aparezca de primero, no
   en el centro; 2 abajo, 3 abajo… más compacta»). Las tarjetas empiezan arriba. Con 1, 2 o 3
   turnos miden lo mismo (un tercio del alto): al llegar otro, los que estaban no se mueven.
3. **Hasta 5 turnos, una columna; desde 6, dos** («a partir de 6, 3 y 3»): 3 y 3, 4 y 3, 4 y 4,
   5 y 4, 5 y 5. **Ninguna tarjeta ocupa las dos columnas.**
4. **El nombre en una línea.** Va en dos solo si así la letra gana al menos un 30 %: los nombres
   completos con 1 a 3 turnos o en dos columnas. Nunca en tres. La letra es la misma en todas.
5. En la Simulación a pantalla completa, los botones van a la derecha, sobre el video, y se van
   solos a los 3 segundos sin mover el ratón: tapaban el nombre de la última tarjeta. Sale
   «Ocultar botones», que ya no hace falta.

La primera vuelta (tarjetas que llenaban todo el alto, nombres en tres líneas y la última a todo lo
ancho) se descartó: el dueño la vio demasiado grande.

## Resultado (1920×1080, de fábrica, con nombres completos en la lista)

| Turnos | Columnas | Nombre | Alto usado |
| --- | --- | --- | --- |
| 1 | 1 | 92 px | 32 % |
| 2 | 1 | 79 px | 66 % |
| 3 | 1 | 74 px | 100 % |
| 4 y 5 | 1 | 48 px | 100 % |
| 6 | 2 (3 y 3) | 41 px | 69 % |
| 7 y 8 | 2 | 41 px | 92 % |
| 9 y 10 | 2 | 41 px | 100 % |

## Lo que encontró la prueba

- En un televisor vertical con un turno, la franja cortaba «CONSULTA EXTE…» y se perdía el
  número: el tamaño mínimo de la franja crecía con el del nombre. Ahora el consultorio cabe
  siempre, con prueba en diez pantallas.
- Con «reducir movimiento» activado, al abrir la pantalla las tarjetas salían un instante sin
  nombre (`invisible` se hereda y cada texto volvía un cuadro después que su caja).

## Tareas

- [x] T-63.1 Orden por número, con pruebas.
- [x] T-63.2 Tarjetas compactas en lista: 1 a 5 en una columna, desde 6 en dos, sin ninguna a todo
  lo ancho.
- [x] T-63.3 La franja no corta el consultorio.
- [x] T-63.4 Botones de la Simulación que se van solos.
- [x] T-63.5 Vista en `/pantalla/muestra` de 1 a 10 turnos (1920×1080), y casos en 1366×768 y
  1080×1920; y la Simulación llamando en vivo.
- [x] T-63.6 El Backend aplicó el mismo orden y las mismas tarjetas en la liviana (su SPEC-52).
- [ ] T-63.7 Que el dueño la vea en el televisor.
