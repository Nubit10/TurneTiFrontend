# SPEC-11 — Mejora de la portada (`/`)

Estado: en progreso (7-dic-2026). Alcance: `/`
(`components/inicio/SeccionInicio.tsx`, `components/inicio/piezas.tsx`,
`components/inicio/SeccionNosotros.tsx`). Contrato con el Backend: sin cambios.

## Problema

El dueño pidió mejorar la usabilidad y el aspecto profesional de la portada
"sin recargarla" (7-dic-2026). Análisis de la página actual:

1. **Beneficios genéricos**: "Mejor experiencia", "Operación más eficiente",
   "Mayor control" sirven para cualquier software; no dicen qué hace Turnetix.
2. **Portátil con menús que no existen**: "Pacientes", "Turnos" no son
   nombres del menú real (mismo problema que D-2 de SPEC-09).
3. **La página termina sin acción**: después del portátil viene el pie. El
   visitante que llegó al final no tiene a dónde ir.
4. **La demo interactiva (`/demo`) no se ofrece** desde la portada, aunque es
   lo que mejor explica el producto.
5. **Lo que nos diferencia no se ve arriba**: 100 % web, sin instalar,
   integración con Salud Plus y otros sistemas, voz en la sala.
6. Botones hechos con `<a>` y sin foco visible con teclado.

## Propuesta

Misma estructura y la misma cantidad de bloques (no se recarga):

1. **Portada**: se conserva el título y la foto del bosquejo. Botones:
   "Probar la demo" (principal, `/demo`) y "Ver planes" (`/planes`). Sin
   "Solicitar demostración" (dueño, 7-dic-2026): es la frase de todos los
   proveedores, como Salud Plus; la demo de Turnetix se prueba sola.
   Debajo, una línea de 3 datos cortos con ícono: "100 % web, sin instalar",
   "Llamado con voz en la sala", "Integración con tu sistema de salud".
2. **Franja de aliados** (SPEC-10): sin cambios.
3. **"Así funciona"** reemplaza a Beneficios: 3 pasos concretos numerados
   (Admisión registra la llegada · El médico llama desde su consultorio ·
   El televisor muestra y anuncia por voz), con el mismo peso visual.
4. **La plataforma**: menú del portátil con nombres reales (Turnos en curso,
   Citas, Consultorios, Pantallas) y 3 puntos con lo que se hace, más el
   enlace "Ver todos los servicios".
5. **Cierre**: la banda "Hablemos de tu institución" de `/nosotros` pasa a ser
   una pieza común (`BandaDeContacto` en `piezas.tsx`) y se usa también aquí.
6. Enlaces internos con `next/link` y foco visible (`focus-visible:outline`).

Qué NO cambia: cabecera, pie, colores, fotos, otras páginas.

## Tareas

- [x] T-11.1 Spec.
- [x] T-11.2 Puntos 1-6.

## Criterios de aceptación

1. `/` muestra portada, franja, Así funciona, plataforma y cierre, sin
   desbordes en 375 px y escritorio.
2. Ningún texto menciona funciones o menús que el sistema no tiene.
3. `npm run verify` en verde.
