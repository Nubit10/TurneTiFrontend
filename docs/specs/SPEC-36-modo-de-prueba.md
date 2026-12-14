# SPEC-36 — Modo de prueba sin Backend (solo desarrollo)

Estado: retirada (11-dic-2026, pedido del dueño: «quita la parte de la prueba
en el login»). Se borraron el botón, `app/actions/modo-prueba.ts`,
`lib/modo-prueba.ts`, el proveedor de Auth.js, el aviso flotante y los cortes
en `pedirAlBackend` y `proxy.ts`. Queda solo
`components/modo-prueba/backend-de-prueba.ts` para `/muestra-televisores`.

Antes: hecha (11-dic-2026). Pedido del dueño: «entrar a toda la página para
probar algo y en Ajustes cambiar algo para ver cómo se va viendo», sin el
Backend conectado.

## Qué hace

- `/auth/login`, solo con `next dev`, muestra «Entrar en modo de prueba (sin
  Backend)». Entra como administrador de prueba, sin usuario ni contraseña.
- La sesión lleva un token falso (`TOKEN_MODO_PRUEBA`, `lib/modo-prueba.ts`):
  `pedirAlBackend` y `proxy.ts` nunca lo mandan a un Backend; el servidor cae
  en sus valores de fábrica al instante.
- En el navegador, `components/modo-prueba/backend-de-prueba.ts` responde
  `/api/*` (cookie `turnos_modo_prueba=1`): Ajustes, cartelera, voz, logo,
  salas y televisores, galería, catálogos (14 consultorios), `/tickets/board`
  y los canales en vivo. Lo que no conoce lo responde vacío.
- Los datos viven en `localStorage`: lo que se cambia en Ajustes se ve en otra
  pestaña (`/pantalla`, `/tv`) sin recargar.
- Aviso «Modo de prueba» abajo a la izquierda: «Reiniciar datos» y «Salir».
- En producción no existe: ni el botón, ni el proveedor de Auth.js.
- `/muestra-televisores` usa el mismo Backend de prueba.

## Tareas

- [x] T-36.1 Entrada de prueba (botón, proveedor `modo-prueba`, cortes en servidor y proxy).
- [x] T-36.2 Backend de prueba con `localStorage` para todo el panel.
- [x] T-36.3 Recorrido probado: login → Turnos en curso, Citas, Servicios,
      Consultorios, Profesionales, Ajustes → Televisores y `/pantalla`.
