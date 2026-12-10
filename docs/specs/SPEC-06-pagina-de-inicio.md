# SPEC-06 — Página de inicio pública de Turnetix

Estado: en progreso (6-dic-2026). Alcance: `/` (antes redirigía a
`/auth/redirect`), `components/inicio/`, `app/manifest.ts`.
Contrato con el Backend: sin cambios.

## Problema

La raíz del dominio solo redirigía al login. No había una página que explique
qué es Turnetix, sus módulos ni cómo pedir una demostración.

## Propuesta

1. `/` es una página pública de una sola vista con cuatro secciones ancladas,
   copiadas de los bosquejos del dueño (6-dic-2026):
   - `#inicio` — "Transformamos la manera de atender", foto de la sala de
     espera, beneficios y "Todo el flujo de atención en un solo lugar" con un
     portátil que muestra la gestión de turnos.
   - `#nosotros` — "Tecnología al servicio de la salud", foto del equipo,
     valores (Compromiso, Confianza, Cercanía), Misión y Visión.
   - `#servicios` — "Soluciones para una atención más organizada": lista de
     módulos que cambia el detalle de la derecha, y "Todos los módulos".
   - `#contacto` — "Hablemos de tu institución" con el botón de WhatsApp
     (+57 320 568 5222) y el correo nubitechsoluciones@gmail.com.
2. Cabecera fija con el logo, los cuatro enlaces (se marca la sección visible)
   y "Iniciar sesión", que va a `/auth/redirect` (con sesión, a su pantalla;
   sin sesión, al login).
3. Colores de los bosquejos: azul `#0559f4`, títulos `#181735`, fondos
   `#eef5fe`. Tipografía DM Sans, como el login.
4. Las fotos salen de los bosquejos (`public/img/inicio/`). Las pantallas del
   producto (portátil, tarjeta de turnos) se dibujan en HTML, no son fotos.
5. La app instalada abre en `/auth/redirect` (`start_url` del manifiesto),
   así el personal no ve la página pública al abrirla.

No cambia: login, rutas protegidas, `proxy.ts`.

## Cambio (6-dic-2026)

Cada sección es ahora su propia página (pedido del dueño): `/` (portada),
`/nosotros`, `/servicios`, `/demo` (SPEC-08), `/planes` (SPEC-09) y
`/contacto`. La cabecera marca la página abierta (`usePathname`). Todas usan
`components/inicio/MarcoPublico.tsx`.

Cabecera al estilo de agentsapp.ar (pedido del dueño, 8-dic-2026): arriba de
todo es transparente y a todo lo ancho; al bajar más de 40 px se vuelve una
píldora blanca flotante, más angosta, con desenfoque y sombra (transición
suave, apagada con "reducir movimiento"). Enlaces en píldora; la página
abierta en azul claro. En celular el menú se abre dentro de la píldora.

## Decisiones pendientes

- D-1 (resuelta 6-dic-2026): sin formulario. Contáctanos muestra el botón
  de WhatsApp y el correo de Turnetix (`CONTACTO` en
  `components/inicio/piezas.tsx`). El pie ya no repite los enlaces.
- D-2: el sitio sigue con `robots: noindex` (heredado del sistema interno).
  Si la página debe salir en buscadores, hay que permitir indexar solo `/`.

## Tareas

- [x] T-06.1 Página `/` con las cuatro secciones y la cabecera.
- [x] T-06.2 `start_url` del manifiesto a `/auth/redirect`.
- [ ] T-06.3 Resolver D-1 y D-2 con el dueño.

## Criterios de aceptación

1. `/` muestra las cuatro secciones como en los bosquejos, en escritorio y
   en celular (menú plegable).
2. Los enlaces de la cabecera bajan a cada sección y marcan la activa.
3. "Iniciar sesión" lleva al login o al panel si ya hay sesión.
4. Contáctanos abre WhatsApp y el correo.
5. `npm run verify` en verde.

## Fuera de alcance

Blog, precios, varios idiomas, envío real del formulario al Backend.
