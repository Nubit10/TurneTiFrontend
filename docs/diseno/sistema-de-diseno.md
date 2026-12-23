# Sistema de diseño

Referencia visual: `C:\Users\Jesus\Music\Terram-main` (solo lectura):
`app/globals.css`, `components/ui/*`, `components/brand/*` y la sección "UI"
de su `AGENTS.md`. Plan de migración: `docs/specs/SPEC-04-sistema-de-diseno.md`.

Estado: **tokens base aplicados** (5-dic-2026). Las pantallas todavía usan el
estilo anterior y se migran una por una (SPEC-04).

## Principios (de Terram)

1. Limpio, rápido y responsive. Textos en español (es-CO).
2. Lienzo claro (`bg-canvas`) con tarjetas blancas (`bg-superficie`), borde
   fino y sombra casi invisible.
3. Un solo color de acción (`primario`) para lo que se puede pulsar. La marca
   no se usa como color de botón.
4. Movimiento solo con `opacity` y `transform`. Nunca animar `width`, `height`,
   `top` o `left`. Todo se apaga con `prefers-reduced-motion`.
5. El contenido nunca depende de una animación para verse.
6. Todo lo clicable muestra la mano. Foco visible solo con teclado.
7. Íconos solo desde un registro único (ver "Íconos"). Nunca emojis ni
   símbolos de texto (←, ✓, ✕) como íconos.

## Tokens

Definidos en `app/globals.css` (`--ds-*`) y expuestos en `tailwind.config.ts`.

| Token | Clase | Valor hoy | Uso |
| --- | --- | --- | --- |
| `--ds-canvas` | `bg-canvas` | `#f7f7f4` | Fondo del panel |
| `--ds-superficie` | `bg-superficie` | `#ffffff` | Tarjetas, modales, menús |
| `--ds-tinta` | `text-tinta` | `#18181b` (zinc-900) | Texto principal |
| `--ds-tinta-suave` | `text-tinta-suave` | `#52525b` (zinc-600) | Texto secundario |
| `--ds-borde` | `border-borde` | `#e4e4e7` (zinc-200) | Bordes |
| `--ds-primario` | `bg-primario` | `#1a54b8` | Acción principal |
| `--ds-primario-hover` | `bg-primario-hover` | `#1b4794` | Hover de la acción |
| `--ds-primario-suave` | `bg-primario-suave` | `#dbe8fe` | Selección, fondos de estado activo |

Terram usa esmeralda (`emerald-700`) como primario. Aquí el primario es el azul
de acción del hospital, para no romper la identidad institucional. **La
decisión final de paleta está abierta en SPEC-04 (D-1).**

Neutros: escala `zinc` de Tailwind. Estados: `emerald` éxito, `amber` aviso,
`red` error, siempre con texto que diga el estado (no solo color).

## Tipografía

Geist Sans (ya instalada, `geist/font/sans`), igual que Terram. Títulos con
`text-wrap: balance` y párrafos con `text-wrap: pretty` (regla base).

| Rol | Clases |
| --- | --- |
| Título de página | `text-xl sm:text-2xl font-semibold tracking-tight text-tinta` |
| Título de tarjeta/modal | `text-lg font-semibold tracking-tight` |
| Texto | `text-sm text-tinta` |
| Secundario | `text-sm text-tinta-suave` |
| Etiqueta de grupo | `text-[10.5px] font-medium uppercase tracking-wider text-zinc-400` |

## Espaciado y forma

- Tarjeta: `rounded-2xl border border-borde bg-superficie p-4` (`p-3` densa).
- Campo y botón: `rounded-lg`. Modal: `rounded-3xl` (arriba en móvil).
- Área táctil mínima: 40 px (`min-h-10`), 44 px en acciones principales
  (`min-h-11`). Casillas de al menos 18 px.
- Rejillas responsive con base `grid-cols-1` explícita.

## Componentes

| Componente | Terram | Aquí | Regla |
| --- | --- | --- | --- |
| Botón primario | `rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60` | `components/ui/Button.tsx` | Usar `bg-primario hover:bg-primario-hover` |
| Modal | `components/ui/modal.tsx` | `components/ui/Modal.tsx`, `BottomSheet.tsx` | Hoja desde abajo en móvil, centrado en escritorio. Portal a `body`. Cierra con atrás, Escape, X o tocando afuera. Bloquea scroll. Devuelve el foco |
| Confirmación | `ConfirmAction` | `components/ui/ConfirmModal.tsx` | Toda acción destructiva pide confirmación |
| Formularios | `FormModal` | `Modal` + `PasosDeVentana` | "Crear" abre en modal, no queda abierto en la página. Flujos largos en pasos. Estilo CliqCut (8-dic-2026): título "Nombre · Paso N de M", pasos en píldoras (en curso con borde azul, hechos en azul lleno con palomita, tres visibles a la vez) y pie blanco con botones parejos de 48 px (`BOTONES_DEL_PIE`) |
| Pestañas | `tabs.tsx` | `Pestanas.tsx` | Las listas de una página se dividen en pestañas |
| Fila de chips | `chip-scroller.tsx` | — (pendiente) | Sin barra visible, flechas y arrastre |
| Esqueleto | `skeletons.tsx` + `loading.tsx` | `Loader.tsx` | Cada segmento que carga datos tiene `loading.tsx` |
| Drawer / menú móvil | `drawer.tsx`, `mobile-nav.tsx` | `AppShell.tsx` | Portal, atrás, Escape, scroll lock; se cierra al cambiar de ruta |

## Sidebar y layout

Solo el administrador y el super administrador tienen menú lateral. Admisionista, portero y
médico usan la barra de arriba (`BarraSuperior`, SPEC-57).

Terram `PanelShell`:

- **Escritorio (`lg`)**: menú lateral fijo `w-64`, `sticky top-0 h-dvh`,
  `border-r border-zinc-200 bg-white`: logo, contexto, buscador, árbol de
  secciones con scroll propio y, abajo, usuario + salir.
- **Tablet y móvil**: encabezado `h-14` `sticky` con `bg-white/80
  backdrop-blur`, botón de menú lateral (drawer), logo y acciones.
- Contenido sobre `bg-canvas`.

Aquí: `components/layout/AppShell.tsx` + `RoleShell.tsx` +
`navigation.ts`. Se migra en SPEC-04, fase 2.

## Íconos

Terram centraliza en `components/ui/icons.tsx` (React Icons, set Lucide,
`aria-hidden` cuando decoran). Aquí se usa `@phosphor-icons/react` importado
suelto en 44 archivos. Regla desde ya: los íconos nuevos se importan desde un
registro único (`components/ui/iconos.tsx`, SPEC-04 fase 1). Cambiar de set
(Phosphor o Lucide) es la decisión D-2 de SPEC-04.

## Movimiento

Animaciones disponibles (`tailwind.config.ts`): `animate-fade-up`,
`animate-fade-in`, `animate-page-in`, `animate-pop-in`, `animate-drawer-left`,
`animate-drawer-up`, y `.stagger` con `style={{ '--i': n }}`. Las propias del
proyecto (`flotante-*`, `ventana-entra`, `funde`) siguen válidas.

## Responsive

Mobile first. Puntos: `sm` 640, `md` 768, `lg` 1024 (aparece el sidebar fijo).
Probar siempre a 320 px de ancho, sin scroll horizontal. Lo que se abre en
capas (modal, drawer) se cierra con el botón atrás del teléfono.

## Excepción: pantalla de sala de espera

`/pantalla` y `/tv` tienen su propia paleta oscura y tipografía grande, pensada
para leerse de lejos. No se migran a este sistema.
