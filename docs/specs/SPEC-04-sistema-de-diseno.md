# SPEC-04 — Migración al sistema de diseño (Terram)

Estado: propuesta (5-dic-2026). Alcance: `app/globals.css`,
`tailwind.config.ts`, `components/ui/*`, `components/layout/*` y luego cada
pantalla de `/admin`, `/operador`, `/consultorio`, `/medico`, `/mi-cuenta`,
`/auth`. Fuera: `/pantalla` y `/tv`. Contrato con el Backend: sin cambios.

## Problema

El panel tiene su propio estilo (teal institucional, sombras en capas,
componentes propios). Se adopta el sistema de Terram para tener una base
consistente: tokens, modales, botones, íconos, sidebar, espaciado y reglas de
movimiento. Estándar completo: `docs/diseno/sistema-de-diseno.md`.

## Hecho (fase 0, 5-dic-2026)

- Tokens `--ds-*` en `app/globals.css` y clases `canvas`, `superficie`,
  `tinta`, `borde`, `primario` en `tailwind.config.ts`.
- Animaciones de Terram (`fade-up`, `fade-in`, `page-in`, `pop-in`,
  `drawer-left`, `drawer-up`, `.stagger`).
- Reglas base: cursor de mano, `not-allowed` en deshabilitados,
  `text-wrap` en títulos y párrafos.
- Ninguna pantalla cambió de aspecto.

## Decisiones pendientes

- **D-1 Paleta primaria.** Opciones: (a) esmeralda de Terram; (b) azul de
  acción del hospital (`acento-700`, hoy en el token); (c) teal institucional.
  Recomendación: (b). El sistema de Terram se adopta en estructura y reglas, y
  el hospital conserva su identidad.
- **D-2 Set de íconos.** (a) Seguir con Phosphor en un registro único;
  (b) cambiar a React Icons/Lucide como Terram. Recomendación: (a). Ya hay 44
  archivos con Phosphor y el registro da el mismo control.
- **D-3 Tailwind 4.** Terram usa v4 (`@theme`). Recomendación: quedarse en v3
  durante la migración visual y subir de versión en una spec aparte.

## Fases y tareas

- [ ] T-04.1 Registro de íconos `components/ui/iconos.tsx` y regla de lint que
  prohíbe importar `@phosphor-icons/react` fuera de él.
- [ ] T-04.2 `Button`, `Modal`/`BottomSheet`, `ConfirmModal`, `Pestanas`,
  campos, `Card` con tokens y medidas de Terram.
- [ ] T-04.3 `ChipScroller` y `skeletons` + `loading.tsx` por segmento.
- [ ] T-04.4 `AppShell`: sidebar fijo `w-64` en `lg` y encabezado con drawer en
  móvil (patrón `PanelShell`).
- [ ] T-04.5 Login (`AuthShell`).
- [ ] T-04.6 Pantallas, una por PR: operador, admisiones, citas, consultorio,
  admin (servicios, profesionales, usuarios, ajustes, reportes...).

## Criterios de aceptación

1. Cada pantalla migrada usa solo tokens (`bg-canvas`, `text-tinta`,
   `bg-primario`...) y componentes de `components/ui`.
2. A 320 px no hay scroll horizontal. Modales como hoja en móvil.
3. Con "reducir movimiento" no hay animaciones.
4. Foco visible con teclado en todos los controles.
5. Capturas antes y después, escritorio y móvil.
6. `npm run verify` en verde.

## Riesgos

- Regresiones visuales en pantallas de uso clínico. Por eso: una pantalla por
  vez, con prueba en el navegador.
