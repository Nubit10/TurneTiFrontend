# SPEC-62 — Simulación de la sala para el usuario de prueba

Estado: hecha y probada en local (23-dic-2026); falta T-62.7. Alcance: `/admin/simulacion` (reemplaza a
`/admin/pruebas`), el menú del administrador y la sesión.
Contrato con el Backend: sin cambios. La simulación solo lee.

## Problema

El dueño necesita ver y oír cómo se comporta la pantalla de la sala antes de
mostrarla: cuántos consultorios caben, cada cuánto se llama, si la voz alcanza a
decir a todos. Hoy eso obliga a cargar citas, registrar llegadas y llamar una por
una desde varios navegadores.

Además es algo que **solo debe tener el usuario de prueba**: un administrador de un
hospital real no debe verlo.

## Hallazgos

- `/admin/pruebas` («Simulación de carga») existe desde el monolito, pero llama a
  `/api/turnos/simulacion`, que el Backend no tiene, y depende de la «cuenta de
  demostración» (`sesion.user.demostracion`), que el Backend nunca marca. Nadie la
  puede abrir.
- `app/pantalla/Cartelera.tsx` solo pinta lo que recibe: sirve sin Backend.
- `lib/turnos/cola-de-voz.ts` es la cola real de la voz: dice un llamado a la vez y
  descarta el que lleva más de 20 s esperando (SPEC-26). Con llamados muy seguidos
  la voz no alcanza, y hoy nada lo muestra.
- El texto del llamado lo arma el Backend (`callText`). Para un llamado inventado no
  hay ruta que lo devuelva, así que aquí se arma con las mismas reglas y los
  ajustes guardados en Sonido y voz.

## Propuesta

1. Sección «Simulación», en el grupo Pruebas del menú, en `/admin/simulacion`. Todo
   pasa en el navegador: no crea turnos, no toca la base y no suena en los
   televisores del negocio.
2. **Quién la ve:** los administradores cuyo usuario esté en
   `TURNOS_USUARIOS_DE_PRUEBA` (variable del servidor del Frontend, separada por
   comas). Sin la variable, nadie. Se resuelve en el servidor en cada petición.
3. **Datos:** «Inventados» o «Los míos» (consultorios, ventanillas, médicos y los
   pacientes con cita hoy). Si los míos no alcanzan, se completan con inventados.
4. **Escenarios** de un toque (sala tranquila, día normal, hora pico) y, debajo,
   cada control: consultorios (1 a 14), ventanillas (0 a 3), cada cuánto se llama,
   cuántos llaman a la vez, cada cuánto llega un paciente, si se repite el llamado
   a quien no llega, y nombres largos. Se pueden mover sin detener la simulación.
5. **Sonido:** campana y voz, solo voz, solo campana o nada; de partida, lo guardado
   en Ajustes. La voz usa la cola real de la sala y la voz de este navegador.
6. **Lo que se ve:** la cartelera real, en pequeño y a pantalla completa, con lo que
   se oye escrito debajo, cuántos esperan, cuántos llamados van, cuánto dura cada
   anuncio y cuántos se quedaron sin decir. Si el ritmo es más rápido que la voz, lo
   dice y propone cada cuánto llamar.
7. «Llamar ahora», «Pausar» y «Reiniciar».

Se borran la pantalla vieja y su código (`simulacion-carga`, `ritmo-de-simulacion`,
`reubicacion-de-simulacion`, `simulacion`).

## Decisiones

- D-1 (tomada): la marca «usuario de prueba» va en una variable del Frontend y no en
  el Backend. Es un permiso de pantalla sin datos nuevos: quien la abre ya es
  administrador y ya ve esas citas. Si más adelante se quiere marcar desde Usuarios,
  hará falta un campo en `/api/users`.
- D-2 (tomada): no se envía a los televisores reales, para no confundir a la sala.
  Para verla en un televisor se abre esta página en su navegador. Los llamados reales
  contra la base local ya los hace `npm run simular:llamados` del Backend.

## Tareas

- [x] T-62.1 Motor puro (`lib/simulacion/`) y sus pruebas.
- [x] T-62.2 Frase del llamado con las reglas del Backend y sus pruebas.
- [x] T-62.3 Usuario de prueba: variable, sesión, menú y página.
- [x] T-62.4 Pantalla con escenarios, controles, sonido y pantalla completa.
- [x] T-62.5 Borrar la simulación vieja.
- [x] T-62.6 Prueba en el navegador: a pantalla completa, a 1600, 1440, 1024 y 375, y con
  usuarios que no son de prueba (portero, admisionistas y el mismo administrador fuera de
  la lista: no ven la sección y la dirección los devuelve a su pantalla).
- [ ] T-62.7 Que el dueño la oiga en Chrome o Edge. El navegador de la prueba no trae voz
  en español; el orden, la espera de 20 s y las pausas se comprobaron con una voz simulada.

## Lo que encontró

- Los nombres largos escritos en minúsculas («Carlos Alejandra Gómez Ballesteros») salían
  cortados con puntos suspensivos en la cartelera real: se medían como llegan y se pintan en
  mayúsculas, que ocupan más. Corregido en `lib/turnos/distribucion-tarjetas.ts`, con su
  prueba.
- Con la frase de fábrica, cada anuncio dura unos 3 segundos: la voz alcanza a decirlos todos
  si se llama a una persona cada 4 segundos o más.

## Criterios de aceptación

1. Con 5 consultorios y un llamado cada 2 s, la cartelera cambia cada 2 s y la voz
   dice los llamados en orden; los que esperan más de 20 s se cuentan como «sin
   decir» y se avisa.
2. Cambiar el ritmo o los consultorios se nota sin reiniciar.
3. Un administrador que no está en la lista no ve la sección ni puede abrirla por su
   dirección.
4. La simulación no hace ninguna petición que escriba.
5. `npm run verify` en verde.

## Fuera de alcance

- El diseño propio de cada televisor (video, imágenes): ya se ve en Televisores →
  «Ver en pantalla completa».
- Simular la vista del médico, la admisionista o el portero.

## Riesgos

- La voz es la de este navegador: si el servidor tiene su propia voz (Piper), en el
  televisor puede sonar distinta. La pantalla lo dice.
