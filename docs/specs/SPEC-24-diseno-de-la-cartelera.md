# SPEC-24 — Diseño nuevo de la cartelera de la sala

Estado: en progreso (9-dic-2026). Pedido del dueño con una imagen de
referencia ("aplica ese diseño, tal cual, para las pantallas").
Alcance: `app/pantalla/Cartelera.tsx`, `MarcoCartelera.tsx`,
`FilaCartelera.tsx`, `ControlesPantalla.tsx`, `components/ui/IndicadorConexion.tsx`,
`public/img/pantalla/contenido-institucional.webp`. Vale para `/pantalla`,
"Abrir pantalla", la vista de Turnos en curso que use `Cartelera` y `/tv`.

## Problema

La cartelera tenía la foto de fondo a pantalla completa, la tabla centrada y
una banda azul al pie. El dueño quiere el diseño de su imagen.

## Diseño (la imagen)

- Fondo azul muy claro con una onda blanca suave detrás de la cabecera.
- Cabecera: círculo blanco con la cruz azul, línea, nombre del hospital en
  negrita azul oscuro y el lema debajo. A la derecha la hora grande
  ("10:01 p. m."), línea y la pastilla verde "Pantalla conectada" (roja
  "Reconectando" si se cae). Sin fecha. Los mandos de sonido y pantalla
  completa quedan, discretos: solo se ven al pasar el mouse o con el foco; los
  avisos de sonido apagado y "sala en silencio" se ven siempre.
- Izquierda (≈ 57 %): tarjeta blanca "Turnos en atención" con barra azul
  oscura, ícono de personas y la pastilla blanca "Módulos personalizables".
  Debajo, la fila de títulos en fondo claro (texto azul oscuro, sin íconos) y
  las filas como tarjetas blancas con sombra: ícono de persona sin círculo,
  nombre EN MAYÚSCULAS en negrita, línea vertical entre columnas y la cajita
  (consultorio o turno) en azul vivo. La fila recién llamada: fondo azul
  claro con borde azul y su cajita en azul oscuro.
- Derecha (≈ 43 %): panel "Contenido institucional" con esquinas redondeadas.
  De fábrica, la foto de la imagen de referencia (con el botón y el rótulo).
  Si el administrador eligió una foto de fondo, va aquí, con el degradado azul
  y el rótulo "Contenido institucional" encima. Con "sin fondo", no hay panel
  y la tarjeta de turnos usa todo el ancho.
- Sin pie: el mensaje del pie y los avisos fijos ya no se muestran.

Las columnas siguen siendo las de Ajustes (hasta 5) y el reparto
(`planDeCartelera`) no cambia: mide el hueco de la tarjeta.

## Tareas

- [x] T-24.1 Cabecera, fondo y pastilla "Pantalla conectada".
- [x] T-24.2 Tarjeta "Turnos en atención", títulos y filas.
- [x] T-24.3 Panel de contenido institucional con la foto elegida.
- [x] T-24.5 (9-dic-2026, imagen del dueño) Hasta 7 turnos en una columna;
      desde 8, dos columnas parejas (8 = 4 + 4, 10 = 5 + 5, 12 = 6 + 6;
      `MAXIMO_POR_COLUMNA = 7`). Sin fila de títulos: cada tarjeta lleva el
      suyo en letra chica sobre su dato ("Consultorio" sobre el número,
      `ETIQUETA_EM`), y la fila recién llamada, la pastilla verde
      "En atención" bajo el nombre. En 4:3 (una columna) caben 12 a la vista;
      con más, páginas.
- [x] T-24.6 (segunda imagen del dueño) En una sola columna, el título va
      dentro de la cajita azul, en blanco sobre el número; la cajita se
      ensancha hasta 5 em quitándole al nombre (sin dejarlo bajo 16 em,
      `rejaDeUnaColumna`) y la persona va en un cuadro azul claro (azul con
      la persona blanca en la recién llamada). En dos columnas sigue el
      título encima de la cajita.
- [ ] T-24.4 Que el dueño lo revise en el televisor.

## Decisiones abiertas

- D-1 "Módulos personalizables" es texto de la imagen; en la sala no le dice
  nada al paciente. ¿Se deja?
- D-2 La vista previa del fondo en Ajustes (`ElegirFondo`) aún lo muestra a
  pantalla completa, no en el panel.

- [x] T-24.7 Con una sola columna la cajita del consultorio mide lo que lleva dentro (mín. 5 em, máx. 16 em); el nombre toma el resto.

## Tercera imagen del dueño (19-dic-2026)

- [x] T-24.8 Cada turno es una tarjeta: franja azul arriba con el consultorio
  («Consultorio 1»: lugar y número; sin número, su nombre) y, en blanco, el
  nombre del paciente grande y centrado; las demás columnas elegidas en
  Ajustes van en una línea debajo («C. EXT.»). Un puesto de admisión:
  «Admisiones» en la franja y el puesto bajo el nombre. Las tarjetas llenan
  el ancho de su columna (una o dos, como antes decide `planDeCartelera`).
  La barra «Turnos en atención» lleva el título al centro con una línea a
  cada lado. La recién llamada: azul claro con la franja más oscura. Visto
  en `/pantalla/muestra` (1 + admisión, 12 con nombres largos) a 1920×1080.
- [x] T-24.9 El título «Turnos en atención» y las tarjetas con sus medidas en
  `style`: en un `next dev` abierto antes las clases nuevas de Tailwind no
  existían y el título salía diminuto en el televisor.
