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

## Cartelera compacta y nombres que siempre se leen (22-dic-2026)

- [x] T-24.10 Pedido del dueño, con foto del televisor. Antes: con un turno la
  tarjeta llenaba media pantalla pegada arriba y, con 12, un nombre largo bajaba a
  unos 21 px y el consultorio a 18 px, cada nombre con un tamaño distinto. Ahora
  (`lib/turnos/distribucion-tarjetas.ts`):
  - La letra del nombre es la mayor que quepa y la misma en todas las tarjetas. Un
    nombre largo se parte en dos líneas antes que achicarse; solo uno larguísimo
    achica la suya.
  - De fábrica, hasta 5 turnos una columna y desde 6, dos. Depende de la cantidad y
    del espacio, nunca de los nombres. Hasta 15 a la vista; con más, páginas.
  - Con uno o dos turnos, tarjetas compactas al medio; desde 3 llenan el alto.
  - La franja dice el lugar completo: «Admisiones · Ventanilla 1», «Consultorio 1 ·
    Odontología». El detalle baja al cuerpo solo si en la franja achica el lugar.
  - «NUEVO» va en la franja, junto al lugar: ya no tapa nada.
  - Medido en el navegador de 1 a 12 turnos a 1920×1080 y 1366×768, con nombres
    largos y con ventanillas: ningún nombre cortado ni salido. A 1920×1080 el nombre
    va de 92 px (uno) a 45 px (12 cortos) o 35 px (12 largos).
  - `planDeCartelera` (`distribucion-cartelera.ts`) ya no lo usa ninguna pantalla;
    queda con sus pruebas hasta que el dueño diga si se borra.

## Sin la columna «Servicio» (22-dic-2026)

- [x] T-24.11 Pedido del dueño: «C. EXT.» y «ODONT.» sobraban bajo el nombre, porque la
  franja ya dice el lugar; dos consultorios con el mismo número los distingue la voz. Era la
  columna «Servicio» de Ajustes → Sala de espera → Cartelera → Columnas.
  - Se retiró: no se pinta aunque esté guardada, no se ofrece y no se manda al guardar los
    ajustes. De fábrica quedan Paciente y N.º. Si era la única encendida, se enciende Paciente.
  - Salió también «Columna Servicio» de cada televisor (SPEC-34), que solo cambiaba esa
    columna, y el interruptor «Ícono del servicio junto al número», que no pintaba nada desde
    T-24.8.
  - En Abreviaturas ya no se sugieren servicios; los guardados se marcan y se pueden quitar.
  - La franja no repite la abreviatura: el Backend manda el servicio abreviado y podía salir
    «C. EXT. CONSULTA EXTERNA 1». Ahora «CONSULTA EXTERNA 1», o «CONSULTORIO 1» si el nombre
    no dice el servicio (`partesDeConsultorio`).
  - Programa, Especialidad, Médico, Hora y Documento siguen disponibles.
  - Al Backend: `docs/backend/prompt-cartelera-sin-servicio.md` (`serviceName` completo).
