# SPEC-59 — Ajustes: Cartelera y Sonido y voz por apartados

Estado: hecha y probada en local (22-dic-2026); falta que el dueño la revise en su base. Pedida por el dueño ese día: las dos pestañas estaban
desorganizadas, eran largas y no se entendían. No cambia el contrato ni pide nada al Backend.
Televisores no se toca. Desde el 25-dic-2026 (T-59.9), Cartelera tiene solo Fondo y Logo, y Sala de
espera es una sola fila en Ajustes: donde esta spec hable de «Datos del turno», «Abreviaturas» o «Un
turno», vale lo que dice T-59.9.

## Prueba de usabilidad (antes, a 1366 × 768)

| | Cartelera | Sonido y voz |
| --- | --- | --- |
| Alto de la página | 3,2 pantallas | 3,1 pantallas (14 consultorios) |
| Botones y campos a la vez | 25 | 56 |
| Barras o botones de guardar | 1, más el logo | 2 distintos |

Lo que se encontró:

1. **Opciones que no hacen nada.** Desde SPEC-24 y SPEC-48 cada turno es una tarjeta: el lugar y
   el nombre salen siempre, y los títulos de las columnas no se pintan. Aun así se podía apagar
   «Paciente» y «N.º», ordenarlas y cambiarles el título, sin efecto en el televisor.
2. **No se ve el resultado.** Había una franja azul con los títulos, que ya no existe así.
3. **Tres interruptores para una sola pregunta.** Qué suena salía de «Sonido encendido», «Voz
   encendida» y «Campana antes de hablar», en dos tarjetas y con dos «Guardar».
4. **Todo a la vez y hacia abajo.** La lista de consultorios sola ocupa una pantalla y media.
5. **Lenguaje técnico:** `{number}`, «Frase para un servicio», «columnas activas».
6. **Abreviaturas a mano:** había que escribir el nombre del programa, y debajo se repetía la
   lista completa.

## Qué cambia

1. **Un apartado a la vez.** Bajo las pestañas, cuatro apartados en fila, cada uno con su ícono y
   cómo está hoy. Debajo, a la izquierda lo que se configura y a la derecha el resultado, siempre
   a la vista. Todo va en un solo panel, con líneas y sin recuadros dentro de recuadros (pedido
   del dueño). Las listas largas se desplazan en su sitio.
2. **Cartelera:** Datos del turno, Abreviaturas, Fondo y Logo. El resultado se ve de dos formas:
   «Un turno», de cerca, para leer los datos; y «Pantalla completa», la cartelera de verdad en
   pequeño con turnos de ejemplo (2, 5 o 10). Cada apartado abre en la que le sirve.
   - *Datos del turno:* el lugar y el nombre van fijos («Siempre visible»). Se agregan hasta 3: médico, hora,
     programa, especialidad o documento, y se ordenan.
   - *Abreviaturas:* el apartado **solo existe** si en los datos está el programa o la
     especialidad, y lista solo los nombres de lo que se muestra. Se escribe la abreviatura y el
     turno de ejemplo la va mostrando.
   - *Fondo:* dos opciones con su imagen.
3. **Sonido y voz:** Tipo de aviso, Voz, Texto del anuncio y Consultorios. El resultado es el anuncio, en
   el orden en que se oye, con «Reproducir» y «Probar en los televisores».
   - *Tipo de aviso:* una sola pregunta con cuatro respuestas: campana y voz, solo voz, solo
     campana, sin sonido. Solo sale el volumen de lo que suena.
   - *Consultorios* (rediseñado en T-59.8): el `{number}` del Backend no se ve. «Frase general», «Por servicio» y «Por
     consultorio» van uno a la vez. Si a la frase le falta el número, avisa y lo agrega con un
     botón: sin él, el paciente no sabría a cuál ir.
4. **Un solo «Guardar cambios» por pestaña**, que sale solo con cambios. En Sonido y voz guarda en
   las dos rutas lo que haya cambiado. El logo se sigue guardando al subirlo, y lo dice.

### Interactivas, con guía y mejores términos (T-59.7, pedido del dueño)

- **Se ve lo que se toca.** Al agregar o mover un dato, su fila se desliza y la parte del turno
  se resalta un momento; señalar una fila resalta la suya.
- **Se oye lo que se cambia.** Elegir el tipo de aviso, la voz, la velocidad, un volumen (al
  soltarlo), el mensaje o cómo se pronuncia un consultorio lo reproduce en este equipo. Mientras
  suena, la campana se mece y las palabras se van marcando; lo nuevo de la frase se resalta. Se
  apaga con «Reproducir con cada cambio».
- **Guía.** «¿Para qué sirve cada opción?», junto a las pestañas, abre una franja dentro del
  panel (no tapa nada) que explica el apartado abierto y lleva al anterior o al siguiente.
- **Términos:** «Imagen predeterminada» y no «El de fábrica»; «Tipo de aviso», «Texto del anuncio»,
  «Voz femenina», «Sin sonido», «Reproducir»; «Siempre visible».

### Consultorios y Texto del anuncio (T-59.8, pedido del dueño)

- **Frase general:** tres frases hechas que se eligen de un toque («Consultorio número 3»,
  «Consultorio 3», «Puerta número 3») u «Otra frase», que se escribe en una línea: lo de antes,
  la ficha «su número» y lo de después (`FraseConNumero`). Sin el número, avisa.
- **Por servicio y Por consultorio:** la lista dice qué se anuncia en cada uno, con su botón de
  reproducir y «Personalizado» en los que tienen frase propia, que van primero. Al tocar uno se
  abre su editor en el mismo sitio, sin ventana, y se vuelve con «Todos los servicios» o «Todos
  los consultorios». «Quitar la personalización» lo deja como los demás.
- Un consultorio se dice **con un nombre** («sala rosa») o **con otro número**: ya no hay que
  saber que «7» y «sala rosa» funcionan distinto.
- **El anuncio al lado** es el de ese servicio o consultorio, con su nombre arriba. Los servicios
  también se oyen: `voice/listen` solo recibe `officeId`, así que su frase se manda como
  `officePhrase` de esa prueba, sin guardar nada.
- **Texto del anuncio** (antes «Mensaje»): «¿Qué dice la voz al llamar a un paciente? Es lo que se
  oye en el televisor, en este orden». Al señalar un dato se resaltan sus palabras. «Nombre y
  apellido» y «Nombre completo» en vez de corto y completo. El resultado se titula «Así se oye en
  el televisor».
- Lógica pura en `lib/voz/frase-del-consultorio.ts`. No pide nada al Backend.

### Menos opciones (T-59.9, pedido del dueño, 25-dic-2026)

- **Una sola fila en Ajustes.** «Cartelera», «Sonido y voz» y «Televisores» eran tres filas que
  abrían la misma página, donde ya están como pestañas. Queda «Cartelera, sonido y televisores», que
  abre en Cartelera y avisa si los televisores están sin sonido. «Sistema» pasa debajo, para que las
  dos columnas queden parejas.
- **Cartelera: solo Fondo y Logo.** Se quitan «Datos del turno» y, con él, «Abreviaturas», que solo
  salía si se mostraba el programa o la especialidad. Cada turno muestra el lugar y el nombre. La
  vista previa es siempre la pantalla completa, con 2, 5 o 10 turnos.
- **Lo guardado no se pierde.** Guardar el fondo devuelve al Backend las columnas y las abreviaturas
  tal como estaban, y el televisor las sigue aplicando. En la base local ninguna institución tenía
  datos agregados ni abreviaturas propias. Si en otra base alguna los tiene, seguirán saliendo y ya
  no se cambian desde Ajustes.
- El panel de una pestaña ya no se rodea con el marco negro del navegador: con el teclado se ve el
  mismo aro azul de los demás campos (`components/ui/Pestanas.tsx`).
- Se borraron `EditorAbreviaturas`, `TurnoDeCerca`, `useRealce`, `useNombresDelNegocio`,
  `lib/cartelera/datos-de-la-tarjeta.ts`, `lib/cartelera/abreviaturas-por-nombre.ts`,
  `lib/turnos/sugerir-abreviatura.ts` y sus pruebas (15).

## Reglas

- «Sin sonido» solo apaga el sonido (`soundEnabled`): la voz elegida vuelve al encenderlo.
- «Probar en los televisores» necesita el sonido encendido y guardado.
- La vista previa no pide ni guarda nada: usa la misma `Cartelera` del televisor y, de cerca, los
  mismos textos (`textosDeLaTarjeta`).
- Solo suena uno a la vez, en el navegador de quien configura y nunca al abrir la página. Espera a
  que la frase esté al día; al escribir, a 0,9 s sin teclas. Un fallo al sonar solo no interrumpe
  con un aviso; con «Reproducir», sí.
- Sin la voz del servidor (503) suena la del navegador, y lo dice; si este no puede hablar,
  también lo dice.
- Con «reducir movimiento» del equipo, nada se desliza ni se mece.

## Tareas

- [x] T-59.1 Lógica pura y pruebas: datos de la tarjeta, abreviaturas por nombre, qué suena
- [x] T-59.2 Piezas: apartados y lista que se ordena
- [x] T-59.3 Cartelera
- [x] T-59.4 Sonido y voz
- [x] T-59.5 Repetir la prueba (1366, 1920 y 390 px)
- [x] T-59.7 Interactivas, con guía y mejores términos
- [x] T-59.8 Consultorios por frase, servicio y consultorio, y Texto del anuncio
- [x] T-59.9 Una sola fila en Ajustes y Cartelera solo con Fondo y Logo
- [ ] T-59.6 Que el dueño la revise en su base

## Resultado (T-59.5, a 1366 × 768, con el Backend simulado)

| | Cartelera | Sonido y voz |
| --- | --- | --- |
| Alto de la página, en cualquier apartado | 1 pantalla (antes 3,2) | 1 pantalla (antes 3,1) |
| Botones y campos a la vez | de 5 a 12 (antes 25) | de 4 a 14; 34 en «Por consultorio», dentro de su lista (antes 56) |
| Guardados | 1, más el logo | 1 (antes 2) |

- Con cambios sale la barra de guardar y dos apartados llenos («Texto del anuncio» con tres datos y
  «Por consultorio») se desplazan un poco.
- Recorrido completo: agregar y ordenar datos, sugerir abreviaturas, guardar; sin sonido, activar
  la voz, campana y voz, voz masculina, frase de un servicio y de un consultorio, frase sin
  número, guardar (un solo aviso) y descartar.
- T-59.7: agregar «Hora del llamado» la resalta en el turno; quitar «Especialidad» quita el
  apartado Abreviaturas; elegir «Campana y voz» suena solo, campana y luego voz; agregar «Médico»
  al mensaje marca las palabras al decirse; «sala rosa» en un consultorio hace una sola petición y
  muestra su frase; «Detener» lo calla. El panel de prueba no tiene voz en español: se simuló la
  del navegador y el audio del servidor.
- 1920 × 1080 y 390 px, sin nada por fuera.
- Sin probar: con el Backend real, y el sonido oído en un televisor.

Archivos: `PanelPorApartados`, `ListaOrdenable`, `OpcionesDeAjuste`, `ParteCartelera`,
`VistaPreviaDeLaCartelera`, `TurnoDeCerca`, `EditorAbreviaturas`, `ParteSonido`, `PiezasDeLaVoz`,
`VistaPreviaDelAnuncio`, `useReproductor`, `useMovimiento` y `useRealce` en `app/admin/ajustes/`; la lógica, en `lib/cartelera/datos-de-la-tarjeta.ts`,
`lib/cartelera/abreviaturas-por-nombre.ts` y `lib/voz/que-suena.ts` (17 pruebas). Se quitaron
`EditorColumnas` y `TarjetaVozDelLlamado`. Muestra:
`/muestra-citas?vista=formatos&seccion=sala&parte=cartelera` (o `sonido`).
- T-59.8 (1366, 1920 y 390, con la voz simulada): en Odontología, «Agregar "odontología"» se oye
  «Ana Pérez, consultorio número 3, odontología»; Consultorio 2 con «sala rosa» y con el número 12
  se oye y se ve al lado; guardar y recargar lo conserva; «Descartar» lo devuelve; en blanco dice
  qué se usará. Nada por fuera a 390.
- T-59.9 (1366 y 390, con la muestra): la fila abre las tres pestañas; «Sin imagen» se ve al momento y
  al guardar manda las mismas columnas y abreviaturas; subir un logo lo cambia; la guía dice «2 de 2»;
  en Sonido y voz se siguen ordenando los datos del anuncio. Nada por fuera a 390.
