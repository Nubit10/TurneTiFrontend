# SPEC-57 — Barra de arriba, sin menú lateral, para quien opera

Estado: hecha y probada en local (22-dic-2026). Pedida por el dueño ese día, con una captura
de Admisión: el menú lateral de la admisionista estaba casi vacío. No cambia el contrato ni
pide nada al Backend.

## Qué cambia

1. **Sin menú lateral** para la admisionista y el portero. El administrador y el super
   administrador conservan el suyo. El médico nunca lo tuvo.
2. **Una sola barra arriba**, la misma para los tres: a la izquierda «Turnetix · Panel» y el
   nombre de la institución (sin su logo); al final, quien entró y «Cerrar sesión». La fecha y
   la hora salen de esta barra: le quitaban espacio al nombre de la persona.
   La barra va de orilla a orilla de la ventana, sin márgenes que la centren.
3. **Las pantallas son pestañas en la página**, arriba del contenido y nunca en la barra
   (corrección del dueño, 22-dic-2026). Si la cuenta tiene más pantallas (Agenda de citas,
   Reportes…), salen ahí mismo: caben cuatro, y dos en el celular; las demás quedan en «Más».
   Primero las de Atención y después las de administración que le hayan dado. Con una sola
   pantalla se ve su nombre. Reemplaza los puntos 2 y 3 de la SPEC-55.
4. **Médico:** su consultorio y si la pantalla está en vivo van en la página, arriba de
   «Paciente en atención». «Salir» pasa a «Cerrar sesión», como en el resto.
5. **Admisión en dos columnas**, como Atención: el formulario a la izquierda y «Mis registros
   de hoy» a la derecha. «En vivo» comparte fila con el título, que ahora pregunta «¿Quién
   llegó?» para no repetir la pestaña. Los nombres de la lista ya no se cortan.
6. **Atención más baja:** la espera y las llamadas van junto a «Atendiendo ahora», y «Atendidas
   hoy» junto a la ventanilla. En 1366 × 768 se ven las dos filas de consultorios.

## Reglas

- Sin menú lateral, una pantalla que no salga en las pestañas no se puede abrir: traen todas
  las de la cuenta (`seccionesDeLaBarra`, con prueba).
- En la barra solo va lo que no cambia: marca, institución, quien entró y «Cerrar sesión».

## Tareas

- [x] T-57.1 Barra común (`components/layout/BarraSuperior.tsx`) y marco sin menú lateral
  (`MarcoOperativo.tsx`); `AppShell` elige según el rol (`sinMenuLateral`)
- [x] T-57.2 Pestañas comunes; se quitaron `PestanasDeAdmision` y `PestanasDelUsuario`
- [x] T-57.3 Cabecera del médico con la misma barra
- [x] T-57.4 Admisión en dos columnas y Atención compacta
- [x] T-57.5 Corrección del dueño: barra a todo el ancho; pestañas, consultorio y «En vivo»
  en la página
- [ ] T-57.6 Que el dueño la revise en su base

## Resultado

Visto en `/muestra-admisiones` (`?vista=llamar` o `registrar`, con `&limpia=1`, `&agenda=1`,
`&muchas=1`, `&portero=1`) y `/muestra-consultorio`, a 1920, 1366, 1024 y 390 px: registrar a
una persona, dejar la ventanilla libre y abrir «Más». Sin probar con una sesión real, ni el
botón «Cerrar sesión».
