# SPEC-10 — Página "Sobre nosotros" profesional

Estado: en progreso (7-dic-2026). Alcance: `/nosotros` y la franja de
aliados en `/` (`app/nosotros/page.tsx`, `components/inicio/SeccionInicio.tsx`, `components/inicio/SeccionNosotros.tsx` y piezas
nuevas en `components/inicio/nosotros/`). Contrato con el Backend: sin cambios.

## Problema

La página actual es muy básica: una portada, tres valores y misión/visión. No
cuenta quiénes somos, desde cuándo, con quién trabajamos ni qué nos distingue
(plataforma web, integración con Salud Plus, soporte, seguridad). El dueño la
pidió "como una página profesional" (7-dic-2026).

## Hallazgos

- `components/inicio/SeccionNosotros.tsx`: portada + `VALORES` + `PROPOSITO`.
- Integración con Salud Plus (anexo técnico del hospital): Turnetix **lee**
  por API la agenda del día y la llegada del paciente, en **solo lectura**.
  Salud Plus sigue llevando citas, admisión, historia clínica y facturación.
  Turnetix no guarda información clínica.
- Seguridad real del sistema: el token del Backend nunca llega al navegador
  (ADR-0002), sesión por rol con cierre por inactividad y tope de 12 h
  (`lib/seguridad/sesion-personal.ts`), permisos por usuario.
- Solo hay una institución usando el sistema: ESE Hospital San Rafael de
  Chinú (Córdoba).

## Propuesta

Página en bloques, con los colores `inicio-*` de SPEC-06:

1. **Portada**: "Sobre nosotros · Desde 2026", título, quiénes somos
   (Turnetix by Nubitech, nace en 2026 con el sistema del hospital de Chinú),
   foto del equipo, 3 datos honestos (desde 2026, 100 % web, sin instalar).
2. **Franja de aliados** (cambio del dueño, 8-dic-2026: "como agentsapp.ar",
   reemplaza la banda azul estilo CliqCut del 7-dic): fondo blanco, título
   centrado en gris "Instituciones que confían en nosotros" y una fila de
   logos en gris (`grayscale-[95%]`) que toman su color al pasar el mouse;
   solo el logo, el nombre va en `alt` y `title`. Hasta 5 logos la fila queda
   quieta y centrada; con más se desliza sin parar (lista dos veces, la
   pista corre la mitad), se pausa con el mouse y queda quieta con "reducir
   movimiento". Va en `/nosotros` y en `/` bajo la portada. Lista en
   `INSTITUCIONES`: agregar un aliado es agregar una línea (`proporcion` si
   el logo no es cuadrado). Sin logo, sello con las iniciales.
3. **Nuestra historia**: línea de tiempo corta de 2026 (inicio, desarrollo con
   el hospital, puesta en marcha, integración con Salud Plus).
4. **Lo que nos distingue**: Plataforma web (cualquier dispositivo con
   navegador, sin instalar), Integraciones, Soporte especializado, Seguridad.
5. **Integraciones** (fondo azul claro; el azul oscuro se veía muy subido,
   pedido del dueño 7-dic-2026): bloque de Salud Plus con su logo. El
   esquema va en filas (marca a la izquierda, qué hace a la derecha) para que
   el logo apaisado de Salud Plus se lea bien y un esquema
   Salud Plus → Turnetix → consultorio y televisor. Explica que Salud Plus
   lleva historia clínica, citas y facturación, y que Turnetix solo lee.
   Cierra con "¿Usas otro sistema? Hacemos integraciones a la medida".
   Debe quedar muy claro (dueño, 7-dic-2026) que Turnetix se integra con
   **cualquier** sistema de salud, no solo con Salud Plus: título "Nos
   integramos con el sistema de salud que ya usas", dos tarjetas
   ("Integrado: Salud Plus" y "A la medida: el sistema de tu institución"),
   garantías sin nombrar a Salud Plus, "u otro sistema" en el esquema y una
   llamada destacada con WhatsApp ya escrito.
6. **Cómo trabajamos**: 4 pasos (diagnóstico, configuración e integración,
   capacitación, soporte y acompañamiento) y 4 principios (innovación,
   confiabilidad, compromiso, seguridad) con textos propios.
7. **Misión y visión** (se conservan, más compactas).
8. **Cierre**: "Hablemos de tu institución" con WhatsApp y Contáctanos.

Qué NO cambia: cabecera, pie, otras páginas, colores.

## Recursos que entrega el dueño

- `public/img/nosotros/salud-plus.png` — logo de Salud Plus, tomado de
  saludplus.co (`/assets/logo-color.png`, 300x55). También
  `salud-plus-blanco.png` por si se usa sobre fondo oscuro.
- `public/img/nosotros/hospital-chinu.webp` — logo del hospital (entregado
  por el dueño, reducido a 320 px).

Se configuran en `components/inicio/nosotros/datos.ts`.

## Decisiones pendientes

- D-1: ¿la integración con Salud Plus ya está en operación o en diseño? Hoy
  el texto dice "nos integramos con Salud Plus" sin fecha. Si está en diseño,
  cambiar a "en proceso".
- D-2: ¿se puede publicar el nombre y logo del hospital y de Salud Plus?
  (permiso de marca). Recomendación: confirmarlo por escrito.

## Tareas

- [x] T-10.1 Spec.
- [x] T-10.2 Bloques 1-8 en `components/inicio/nosotros/`.
- [x] T-10.3 Logos reales (Salud Plus, hospital).
- [x] T-10.4 Franja de aliados estilo CliqCut en `/nosotros` y `/`; bloque
  Integraciones en azul claro.

## Criterios de aceptación

1. `/nosotros` muestra los 8 bloques sin desbordes en 375 px y escritorio.
2. La franja muestra los logos en gris y en color al pasar el mouse; con más
   de 5 se desliza, se pausa al pasar el mouse y queda quieta con
   `prefers-reduced-motion: reduce`.
3. Nada promete funciones que el sistema no tiene.
4. `npm run verify` en verde.

## Fuera de alcance

Formularios, testimonios, cifras de pacientes atendidos (no hay datos reales).
