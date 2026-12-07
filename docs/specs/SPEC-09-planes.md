# SPEC-09 — Página de planes

Estado: hecha (6-dic-2026). Alcance: `/planes` (`app/planes/page.tsx`,
`components/inicio/SeccionPlanes.tsx`) y el menú público.
Contrato con el Backend: sin cambios.

## Problema

El visitante no sabía qué podía contratar: solo el software o el software con
el televisor de la sala.

## Propuesta

1. Nueva página `/planes`, "Planes" en el menú, copiada del bosquejo del
   dueño (6-dic-2026).
2. Dos planes:
   - **Digiturno + TV** (destacado, "Solución más completa"): todo el sistema
     más el televisor de la sala, voz, campana y app Android del televisor.
   - **Solo digiturno**: solo el software, para quien ya tiene pantallas o
     quiere empezar solo con el software.
3. Tabla "Compara qué incluye cada plan". Solo se listan funciones que el
   sistema ya tiene: admisiones, citas por jornada, médico con PIN y
   ventanilla, llamar/repetir/ausente, servicios-programas-especialidades,
   usuarios y permisos, estadísticas-historial-reportes PDF, pantalla de sala,
   voz por consultorio, grupos de TV y logo, app Android. "En tu pantalla" =
   funciona en el televisor o monitor que la institución ya tiene.
4. Acompañamiento, Implementación, Escalable, y "¿No sabes cuál plan
   elegir?" con WhatsApp y Contáctanos.
5. Cada plan con el formato del bosquejo del dueño (6-dic-2026): etiqueta
   "Plan completo" / "Plan esencial", título con parte en azul, foto
   (`public/img/planes/`, recortada del bosquejo) y 4 destacados con ícono.
   La foto del portátil muestra módulos genéricos; D-2 la cambia.
6. Los botones de cada plan abren WhatsApp con el nombre del plan escrito.
   Sin precios.

## Decisiones pendientes

- D-1: ¿el plan Solo digiturno incluye usar la pantalla de sala en el
  televisor propio? Hoy la tabla dice "En tu pantalla". Confirmar con el dueño.

- D-2: regenerar la foto del portátil con los módulos reales del sistema
  (Turnos en curso, Citas, Registro de llegada, Consultorios, Profesionales,
  Reportes, Pantalla/Televisores, Ajustes). Hoy dice "Gestión de pacientes",
  "Pacientes", "Llamados"..., que no son nombres del menú.

## Criterios de aceptación

1. `/planes` muestra los dos planes, la tabla y la ayuda para elegir, en
   escritorio y celular sin desbordes.
2. `npm run verify` en verde.
