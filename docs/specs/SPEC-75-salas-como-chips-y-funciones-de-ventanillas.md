# SPEC-75 — Salas como chips en el televisor y funciones de las ventanillas

Estado: hecha y probada en local (25-dic-2026); falta que el dueño la revise.
Pedido del dueño: 25-dic-2026, con capturas y paso a paso; vale como aprobación. Alcance: `/admin/pantallas`,
`/admin/admisiones`, `/operador/registrar`, `/operador/llamar`.
Contrato con el Backend: cambia; necesita su SPEC-63. Ajusta la vista de la SPEC-74.

## Problema

1. En «Salas y televisores» cada sala ocupa una tarjeta grande y otra más para crearla, y abajo el televisor
   repite «Muestra: …». La misma información sale dos veces.
2. Todas las ventanillas de una sala parecen iguales. El portero manda a la sala, no a la ventanilla que hace lo
   que la persona necesita, y el televisor la puede llamar a otra.

## Propuesta

**La sala es un chip** pequeño, morado, solo con su nombre.

- Recién creada queda en «Salas de espera», arriba en la tarjeta del piso.
- Se arrastra y se suelta sobre cualquier televisor de su piso: ese televisor muestra toda la sala. El chip pasa a
  la esquina superior de la tarjeta del televisor y deja de salir arriba. Lo mismo si se marca en «Qué muestra».
- Tocar el chip abre su ventana: nombre, piso, lo que tiene, en qué televisores sale (se puede marcar ahí, para el
  celular y el teclado) y «Eliminar sala» si está vacía.
- «Nueva sala» va en la barra de arriba del piso, junto a los tres puntos. Ya no hay casilla grande para crearla ni
  botón dentro de «Qué muestra», salvo en un piso que todavía no tiene ninguna sala: ahí ofrece crear la primera.

**Funciones de las ventanillas.** En Ventanillas, el botón «Funciones» abre la lista del negocio: crear, cambiar
el nombre y eliminar. Al crear o editar una ventanilla se marcan las suyas, o se crea una ahí mismo. Es opcional.

**El portero elige la ventanilla.** Escribe el nombre y toca la ventanilla: están por piso y sala, cada una con lo
que hace y cuántos esperan. Ese toque registra. Con una sola ventanilla posible, Enter registra.

**La admisionista** ve y llama solo a la fila de su ventanilla. Si alguien llegó a la equivocada, «Editar» la pasa
a otra. El televisor dice la ventanilla y lo que hace.

## Reglas

- Una sala puede salir en varios televisores: su chip va en cada uno. Otra vez se puede soltar en otro televisor
  arrastrándola desde el que ya la muestra; no se quita del primero.
- La × del chip en un televisor deja de mostrar la sala ahí. No se ofrece si es la única sala de un televisor de
  turnos: se quedaría vacío.
- En el televisor el chip es pequeño (letra de 11 px) y va montado sobre la esquina de arriba, medio por fuera de la
  tarjeta (corrección del dueño, 25-dic-2026).
- «Salas de espera» solo aparece si hay alguna sin televisor.
- Arrastrar es una ayuda, nunca la única forma.
- Las salas ya no se ordenan arrastrándolas: arrastrar un chip lo pone en un televisor.
- Al mover, apagar o quitar una ventanilla, quienes la esperaban quedan para cualquiera de su sala.
- Con una sola función, el televisor dice «Reclamar resultados · Ventanilla 1»; con varias, solo la ventanilla;
  sin funciones, «Admisiones · Ventanilla 1».
- Una ventanilla sin nadie que la atienda se puede elegir, pero se dice.

## Tareas

- [x] T-75.1 Contratos, traducción pura y pruebas
- [x] T-75.2 Chips de sala: arrastrar, tocar, crear y quitar
- [x] T-75.3 Funciones en Ventanillas
- [x] T-75.4 Portero y admisionista por ventanilla
- [x] T-75.5 Datos de muestra y rutas
- [x] T-75.6 `verify`, navegador (1366 y 390) y la API en una copia de la base
