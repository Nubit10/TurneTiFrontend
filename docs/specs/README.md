# Specs — cómo se trabaja (Spec-Driven Development)

Referencia: `C:\Users\Jesus\Music\CliqCut\cliqCut-Web` (`AGENTS.md`,
`PRODUCT.md`, `docs/specs/SPEC-NN-*.md`).

## Regla

**Nada se implementa sin spec.** Un cambio de comportamiento, una pantalla
nueva o un cambio de contrato empieza por un archivo `SPEC-NN-titulo.md` en
esta carpeta. Se implementa lo que dice la spec, no más.

Las correcciones triviales (un texto, un estilo puntual, un error de tipos) no
necesitan spec, pero sí se anotan en el registro de `AGENTS.md`.

## Ciclo

```
1. Proponer   SPEC-NN con Estado: propuesta. Problema, alcance, criterios.
2. Decidir    Se resuelven las "Decisiones pendientes" con el dueño.
              Estado: aprobada (fecha).
3. Planear    Tareas T-NN.x en la spec y en el tablero de AGENTS.md.
4. Implementar  Una tarea a la vez. Estado: en progreso.
5. Validar    Criterios de aceptación + `npm run verify` en verde
              + prueba en el navegador si cambia algo visible.
6. Cerrar     Estado: hecha (fecha). AGENTS.md actualizado.
```

Estados válidos: `propuesta`, `aprobada`, `en progreso`, `bloqueada`,
`hecha`, `descartada`. Cada cambio de estado lleva fecha.

## Numeración

`SPEC-NN` correlativo, nunca se reutiliza un número. Las tareas de una spec son
`T-NN.x`. Las decisiones de arquitectura van aparte en `docs/adr/ADR-NNNN-*.md`.

## Plantilla

Copiar `SPEC-00-plantilla.md`.

## Índice

| Spec | Título | Estado |
| --- | --- | --- |
| [SPEC-01](SPEC-01-frontend-solo.md) | El proyecto queda solo como Frontend | hecha (5-dic-2026) |
| [SPEC-02](SPEC-02-sesion-contra-backend.md) | Sesión de funcionarios contra el Backend | hecha, sin verificar contra Backend real |
| [SPEC-03](SPEC-03-contrato-backend.md) | Contrato con el Backend externo | bloqueada (falta URL del Backend) |
| [SPEC-04](SPEC-04-sistema-de-diseno.md) | Migración al sistema de diseño (Terram) | propuesta |
| [SPEC-05](SPEC-05-tiempo-real.md) | Tiempo real: SSE o WebSockets | propuesta |
| [SPEC-10](SPEC-10-sobre-nosotros.md) | Página "Sobre nosotros" profesional | en progreso (7-dic-2026) |
| [SPEC-11](SPEC-11-mejora-de-la-portada.md) | Mejora de la portada | en progreso (7-dic-2026) |
| [SPEC-12](SPEC-12-mejora-de-la-demo.md) | Mejora de la demo | en progreso (7-dic-2026) |
| [SPEC-13](SPEC-13-modulos-a-la-medida.md) | Módulos a la medida en Servicios y Planes | en progreso (7-dic-2026) |
| [SPEC-14](SPEC-14-parrilla-y-consultorios.md) | Parrilla de citas y cambio de consultorio contra el Backend | en progreso (7-dic-2026) |
| [SPEC-15](SPEC-15-carga-de-agenda-y-purga.md) | Carga de la agenda, recalcular jornadas y purga contra el Backend | en progreso (8-dic-2026) |
| [SPEC-16](SPEC-16-citas-por-tarjetas.md) | Citas: un buscador, carga por jornada y tarjetas con scroll infinito | en progreso (8-dic-2026) |
| [SPEC-42](SPEC-42-conector-de-agenda.md) | Traer la agenda del sistema del negocio (conector) | en progreso (13-dic-2026) |
