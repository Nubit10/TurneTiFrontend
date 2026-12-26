# SPEC-52 — Un solo lugar para cada cosa y pantallas que no se contradicen

> Cambiada por la SPEC-73 (25-dic-2026): los consultorios ya no tienen sala.

Estado: hecha y probada en local (22-dic-2026). Aprobada por el dueño por escrito ese día. Contrato:
SPEC-46 del Backend (`isDesk` en `/offices`, `isAdmissions` en `/services` y los
rechazos nuevos, que se muestran con su mensaje).

## Problema

Repetido:

1. La **sala de un consultorio** se cambiaba en Consultorios y en Televisores.
2. El servicio **Admisiones** se apagaba, se borraba o cambiaba de modo en Servicios, y
   sus ventanillas se podían crear también desde «Nuevo consultorio».

Contradictorio:

3. Con el **sonido apagado**, la voz se seguía configurando y «Probar en los TV» no
   sonaba, sin decir por qué.
4. Un televisor de **publicidad** ofrecía «Anunciar en voz alta».
5. Un televisor **solo de admisiones** ofrecía programa y especialidad del médico en
   «Columna Servicio», y las excepciones listaban ventanillas y consultorios que ese
   televisor no muestra.
6. Al **cambiar de sala** un televisor, «Qué muestra» seguía enseñando la sala vieja.
7. Al cambiar el consultorio en la ficha de un médico con **consultorio temporal**, hoy
   no cambiaba nada y no se decía.
8. Textos que mandaban a cosas que ya no existen: «fila de ventanilla», grupos de TV,
   PIN del televisor, y un servicio de ventanilla que «genera turnos».

## Qué cambia

- **Sala**: se elige al crear el consultorio; después se cambia solo en Televisores. En
  Consultorios se ve, con el enlace.
- **Admisiones**: en Servicios solo se le cambia el nombre; lo demás, en Admisiones. No
  sale al elegir el servicio de un consultorio. Una ventanilla no sale en
  Consultorios aunque no se puedan leer las salas (`isDesk`).
- **Sonido y voz**: el interruptor de arriba se llama «Sonido de los televisores» y
  manda sobre todo; apagado, la voz lo avisa y no deja probar en los TV.
- **Televisor**: sin voz en publicidad; sin «Columna Servicio» en solo admisiones; las
  excepciones son de los consultorios que muestra; «Qué muestra» sigue a la sala
  elegida.
- **Ficha del médico**: avisa del consultorio temporal y hasta cuándo.
- Los textos viejos.

## Se dejan así, a propósito

- **Registrar la llegada** en Registro de llegada y en Agenda: es la misma acción y el
  mismo comprobante, para dos cargos distintos.
- **Consultorio habitual** en la ficha y en Citas → Cambiar consultorio →
  Definitivo: la misma regla y el mismo aviso de choque.
- **Crear una sala** en Televisores y al crear un módulo de admisiones: un módulo es una
  sala; el formulario ofrece las que ya existen para no repetirla.

## Tareas

- [x] T-52.1 Consultorios: sala y servicio Admisiones
- [x] T-52.2 Servicios: el de Admisiones
- [x] T-52.3 Sonido y voz
- [x] T-52.4 Televisor: voz, columna y sala
- [x] T-52.5 Ficha del médico y textos
- [x] T-52.6 Probar en vivo

## Resultado

22-dic-2026: 1336 pruebas, tipos, lint y compilación limpios. Visto en el navegador contra
una copia de la base: Consultorios, Servicios, Sonido y voz, los tres tipos de televisor
(cambiando la sala sin guardar) y la ficha de un médico con consultorio temporal. No se
probó con un televisor real ni oyendo la voz.

El mismo día, con el sí del dueño, se borraron tres pantallas viejas sin menú que repetían
otras: `/operador` (Turnos por servicio), `/admin/historico` y `/operador/historico`
(Historial de turnos), con `HistoricoTurnos.tsx` y `lib/ventanilla-recordada.ts`. Quedan
1332 pruebas: se fueron las 4 de la ventanilla recordada.
