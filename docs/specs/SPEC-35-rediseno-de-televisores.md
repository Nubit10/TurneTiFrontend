# SPEC-35 — Rediseño de la pestaña Televisores (UX/UI)

Estado: en progreso (10-dic-2026). Pedido del dueño con 6 capturas de la
pestaña de SPEC-34. **No cambia el contrato con el Backend**: las mismas rutas
de `lib/contratos/salas.ts` y `lib/contratos/galeria.ts`.

Alcance: `app/admin/pantallas/` (tarjetas, editor, diseño, contenido,
vinculación), `app/admin/ajustes/PanelFondoDeLaCartelera.tsx` (sin subir ni
borrar), `components/galeria/` (subida compartida), `app/tv/IngresoConPin.tsx`
(solo textos), `lib/pantallas/diseno-del-televisor.ts` (lógica pura nueva).

## Problema (evaluación heurística de las capturas)

No hay usuarios reales a mano: esto es una **evaluación heurística** (Nielsen)
y recorridos simulados por el agente, no una prueba con personas.

| # | Hallazgo | Heurística | Gravedad |
| - | --- | --- | --- |
| H1 | En la tarjeta el televisor sale como un rectángulo negro diminuto con «Tel…»: no se reconoce ni se ve qué muestra. | Reconocer antes que recordar | 3 |
| H2 | Fila «••• 👁 ⧉» sin texto: no se entiende que es un PIN ni para qué. | Lenguaje del usuario | 3 |
| H3 | «PIN», «Sin aparato», «Desconectar aparato»: palabras técnicas; «aparato» y «televisor» parecen dos cosas distintas. | Lenguaje del usuario | 2 |
| H4 | En el editor el televisor ocupa media ventana en negro y en Diseño se ve dos veces (arriba y el lienzo). | Diseño minimalista | 2 |
| H5 | Diseño: 12 campos X/Y/Ancho/Alto y «Mínimo 4 × 4 cuadros»: obliga a pensar en coordenadas. | Control y libertad / minimalismo | 3 |
| H6 | Cada pestaña tiene su «Guardar»; cambiar nombre + diseño + contenido = 3 guardados y es fácil cerrar con algo sin guardar. | Prevención de errores | 3 |
| H7 | Guardar / Deshacer / Volver a fábrica / Aplicar a toda la sala apilados a lo ancho, en columna. | Estética, jerarquía | 2 |
| H8 | Contenido: «Todos los de la galería» y «Elegir cuáles» como pestañas pequeñas; con «Elegir cuáles» y nada marcado sale «se verá el logo» sin explicar por qué. | Visibilidad del estado | 3 |
| H9 | Para subir una foto hay que salir a Ajustes → Cartelera → Fondo de la sala (otra página), subir y volver. | Flexibilidad, eficiencia | 3 |
| H10 | No se puede reutilizar lo de otro televisor (solo en «Qué muestra»). | Flexibilidad | 2 |
| H11 | Los colores de la miniatura (sky/violeta) y el fondo claro no se veían: todo negro. | Estética | 2 |

Gravedad: 1 cosmético · 2 menor · 3 mayor · 4 catástrofe.

## Diseño

1. **Palabras.** «PIN» → «Código de vinculación» (en el panel y en `/tv`).
   «Sin aparato» → «Sin televisor vinculado». «Aparato» → «Televisor»
   («Desconectar televisor»: deja de mostrar la cartelera y se puede volver a
   vincular; «Borrar televisor»: lo quita de la sala). Pestaña
   «PIN y aparato» → «Vinculación».
2. **Tarjeta del televisor.** Marco de televisor (bisel fino, patita) y dentro
   una vista previa CLARA de lo que muestra: encabezado, filas de turnos de
   ejemplo y la primera foto/video de su contenido (miniaturas de la galería).
   Debajo: nombre, estado con punto de color y, si no está vinculado, el
   código de vinculación a la vista («Vincular con 068»); si lo está, oculto
   con ojo. Clic en el televisor → editor.
3. **Editor.** Arriba una vista previa pequeña y clara (no en Diseño, donde el
   lienzo ES la vista previa). Debajo las pestañas (se conservan):
   General · Qué muestra · Columna Servicio · Diseño · Contenido · Vinculación.
   **Un solo «Guardar cambios»** en el pie para todas las pestañas (un
   `PATCH /screens/:id` con lo cambiado de General, Qué muestra y Columna, y
   un `PUT /screens/:id/display` con diseño y contenido), con «Descartar» y la
   marca • en las pestañas con cambios. Acciones poco usadas («Aplicar diseño
   y contenido a toda la sala») en un menú «Más» del pie, nunca apiladas.
4. **Diseño.** El lienzo 16:9 es la pantalla: arrastrar una sección la mueve;
   sus 8 asas (esquinas y lados) la agrandan o achican. Al agrandar contra una
   vecina, la vecina cede su borde si le queda el mínimo (`cambiarEmpujando`).
   Clic selecciona y saca una barra contextual (nombre, tamaño en palabras,
   «Ocultar»). Las secciones ocultas salen como «+ Video» / «+ Imágenes»; si
   no hay hueco, parten en dos a la sección más grande que pueda
   (`mostrarHaciendoEspacio`). Teclado: flechas mueven, Mayús + flechas
   cambian el tamaño. Sin campos X/Y. Plantillas rápidas con miniatura y la de
   fábrica entre ellas (sin botón aparte). Con dedo también se arrastra.
5. **Contenido.** Por Videos e Imágenes, dos tarjetas de opción grandes:
   «Mostrar todos los videos / todas las imágenes» (lo que se suba después
   también sale) o «Seleccionar videos / imágenes específicos». Galería en
   cuadrícula; en «específicas» cada clic marca con su número de orden.
   «Subir fotos» / «Subir videos» aquí mismo (varios a la vez, con avance);
   lo subido queda marcado. Cada miniatura dice en cuántos televisores se usa.
   «Usar lo de otro televisor…» copia sus listas, tiempos y sonido (copia
   independiente: cambiar uno no cambia el otro). Borrar de la galería avisa
   en qué televisores sale.
6. **Ajustes → Cartelera → Fondo de la sala** solo ELIGE de la galería; ya no
   sube ni borra (la carga está en cada televisor, con enlace).

## Tareas

- [x] T-35.1 Spec y evaluación heurística.
- [x] T-35.2 Lógica pura (`cambiarEmpujando`, `mostrarHaciendoEspacio`,
  `regionArrastrada`, `televisoresQueUsan`, `contenidoCopiadoDe`) y pruebas.
- [x] T-35.3 Palabras, tarjeta con marco y vista previa clara.
- [x] T-35.4 Editor con un solo guardar, Vinculación y menú «Más».
- [x] T-35.5 Diseño por arrastre, asas, barra contextual, teclado.
- [x] T-35.6 Contenido: todas / específicas, subir, reutilizar; fondo sin subida.
- [x] T-35.7 Recorrido simulado con datos de muestra (`/muestra-televisores`,
  solo en desarrollo), corregir y repetir. `verify` en verde.
- [x] T-35.9 Segunda vuelta (pedido del dueño, 11-dic-2026: «organízalo más,
  que se vea profesional»): editor con menú lateral fijo, resumen arriba de
  la lista, tarjetas de televisor con borde y «Configurar», Columna Servicio
  con opciones claras, Videos e Imágenes en dos pestañas, «Copiar de otro
  televisor» en la cabecera. Fotos en `docs/diseno/televisores/`.
- [x] T-35.10 «Ver en pantalla completa» en el editor: la cartelera de `/tv`
  con el diseño y los videos e imágenes sin guardar y turnos de ejemplo
  (3, 6 o 10); Esc cierra solo la vista previa (`lib/pantallas/vista-previa.ts`,
  `lib/turnos/casillas-de-ejemplo.ts`).
- [ ] T-35.8 Prueba con personas sin experiencia técnica (la hace el dueño:
  tareas, clics, tiempo, errores, dudas). **No la puede hacer el agente.**

## Recorridos simulados

Recorrido del agente en `/muestra-televisores` (simulado, NO con personas):
- Editar diseño: seleccionar Turnos y arrastrar su borde → Video cede (2 acciones). «Mostrar imágenes» parte el Video en dos (1 clic). Antes: 4 campos numéricos por sección.
- Contenido: «Seleccionar imágenes específicas» dejaba la lista vacía (el TV mostraba el logo) → corregido: quedan marcadas las que ya salían. Texto «imágenes marcados» → «marcadas». El campo de segundos no dejaba ver el número → más ancho.
- Subir 2 fotos desde el televisor: 2 clics, avance visible, quedan en la galería.
- Guardar nombre + diseño + contenido: 1 clic (antes 3).
- Vinculación: fechas partidas en dos líneas → corregido.

Segunda vuelta (11-dic-2026, simulada, a 1440×900):
- La ventana cambiaba de alto en cada pestaña y la vista previa ocupaba un
  tercio arriba → menú lateral fijo (vista previa, estado y código a la
  izquierda) y alto fijo: nada salta al cambiar de parte.
- Seis pestañas en una fila apretada, sin pista de qué hay dentro → menú en
  tres grupos (Pantalla, Turnos, Televisor), cada parte con su resumen
  («Turnos · Video · Imágenes», «Sin videos · 2 imágenes», «Falta
  vincular») y marca ámbar si tiene cambios o roja si tiene un problema.
- Se abre en Diseño (lo que más se cambia), no en Nombre.
- «Usar lo de otro televisor» era lo primero de «Qué muestra» y de
  Contenido → «Copiar de otro televisor…» arriba a la derecha (Diseño,
  Videos e imágenes, Qué muestra).
- Videos e imágenes, uno debajo del otro, pedía bajar mucho → dos pestañas
  con cuántos hay o «Oculta».
- Columna Servicio con un desplegable de textos largos → 4 opciones con
  ejemplo; excepciones en una lista con estado vacío claro.
- Diseño: lienzo, barra y plantillas se ven sin bajar; la barra no se parte
  en dos líneas.
- Lista: resumen «2 salas · 2 televisores · 1 en línea · 1 sin vincular» y
  cada televisor en su tarjeta con «Configurar».

- [x] T-35.11 (11-dic-2026, fotos del dueño) Cartelera sin franja blanca: las
      filas llenan el alto; etiquetas más grandes; sin «Módulos
      personalizables»; vista previa con 12 y 14; editor angosto sin
      desbordarse. Fotos `8-cartelera-14-turnos.jpg` y `9-sala-modo-prueba-14.jpg`.
- [x] T-35.12 (11-dic-2026) El corte entre una y dos columnas depende del
      diseño (`planDeCartelera`): hasta 5, una; desde 10, dos si caben; de 6
      a 9, dos solo con letra claramente mayor. Medido en 1920x1080 con las
      columnas de fábrica (letra en px, una / dos columnas):
      de fábrica 8: 26/20, 9: 23/20, 10: 20/20 → una hasta 9, dos desde 10;
      solo turnos 7: 30/30, 8: 26/30 → dos desde 8; video abajo → dos desde 6;
      mitad y mitad → nunca dos (con 12 o más, letra mínima y páginas).
      Vista previa con 8 y 9. Fotos 10, 11 y 12 en `docs/diseno/televisores/`.
- [x] T-35.13 (11-dic-2026) La vista previa a pantalla completa usa las
      columnas, abreviaturas y fondo guardados en Ajustes → Cartelera (antes,
      siempre los de fábrica). Turnos de ejemplo con nombres reales (cortos,
      de dos nombres y dos apellidos, con «DE LA») y botón «Nombres largos».
      Visto: Paciente + N.º con 6 y con 14 largos; tres columnas con 14
      largos: pasan a dos líneas, ninguno se corta. Fotos 13 a 15.
