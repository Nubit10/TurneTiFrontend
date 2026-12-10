# SPEC-17 — Citas: filtros en una fila, tarjeta de paciente y X propia

Estado: en progreso (8-dic-2026). Alcance: `/admin/citas` y
`/operador/agenda` (`components/citas/AgendaCitasClient.tsx`) y todos los
buscadores del sistema. Contrato con el Backend: no cambia.

## Problema

1. La jornada iba sola debajo de la tarjeta de filtros, como un bloque de
   60 px: para buscar y cambiar de jornada había que mirar dos sitios.
2. Al buscar un paciente salía la tarjeta de su médico con una sola fila: lo
   primero que se leía era el médico y el paciente quedaba en letra pequeña.
3. Los `type="search"` mostraban la X del navegador (azul, de 9 px en Chrome,
   distinta en cada navegador).
4. Prueba de usabilidad: buscar a un paciente de la tarde con la mañana
   abierta daba "Hay resultados en la otra jornada" y un botón (un clic que
   no decide nada); confirmar la llegada de un paciente buscado eran 2 clics
   (abrir la cita y "Confirmar llegada").

## Propuesta

1. **Una fila de filtros**: Buscar · Jornada · Servicio · Limpiar filtros,
   todos de 40 px. La jornada usa `PestanasDeJornada` con `compacta`
   ("☀ Mañana 99"; el horario va en el `title` y para el lector de
   pantalla). En el móvil bajan de renglón. Las pestañas se ven también
   mientras carga (última cuenta conocida, o sin número).
2. **Tarjeta de paciente**: las tarjetas con `matchedBy: 'patient'` se
   deshacen en una tarjeta por cita (`separarPorCoincidencia`, puro y con
   pruebas): nombre, documento, estado, hora, médico, servicio y
   consultorio, con "Ver cita" y "Confirmar llegada" (hoy y programada). Si
   también hay médicos o consultorios que coinciden, van debajo con el
   título "Médicos".
3. **X propia** (`components/ui/campo-de-busqueda.tsx`): `Entrada` con
   `type="search"` pinta la lupa y una X gris de 28 px que borra y devuelve
   el foco; Escape también borra. La del navegador se esconde en
   `globals.css`. Todos los buscadores pasan a `type="search"`: Citas,
   Profesionales, filtros de Consultorios, Cambiar profesional, PINes,
   historial de equipos bloqueados y el buscador del consultorio.
4. **Menos pasos**:
   - Si lo buscado solo está en la otra jornada, la pantalla se va sola allá
     y lo avisa (solo tras escribir o cambiar el servicio, nunca al elegir la
     pestaña a mano).
   - "Confirmar llegada" en la tarjeta del paciente: 1 clic en lugar de 2.
   - "/" pone el cursor en el buscador.

## Tareas

- [x] T-17.1 Spec.
- [x] T-17.2 X propia y buscadores en `type="search"`.
- [x] T-17.3 Pestañas compactas en la fila de filtros.
- [x] T-17.4 Tarjeta de paciente (`separarPorCoincidencia`, 2 pruebas).
- [x] T-17.5 Salto de jornada, confirmar desde la tarjeta y atajo "/".
- [ ] T-17.6 Prueba por el túnel con `admin`: buscar un paciente de la
  tarde con la mañana abierta, confirmar su llegada desde la tarjeta.
  **Falta:** la contraseña de `admin`.

## Criterios de aceptación

1. Buscar, Jornada y Servicio quedan en la misma línea y con el mismo alto
   (comprobado en `/muestra-ui` a 1440 px: los tres de 40 px).
2. Ningún buscador muestra la X del navegador; la propia borra y deja el
   foco en el campo.
3. Buscar un paciente muestra su tarjeta propia, no la del médico.
4. `npm run verify` en verde.
