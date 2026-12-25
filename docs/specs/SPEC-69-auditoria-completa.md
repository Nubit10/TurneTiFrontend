# SPEC-69 — Auditoría completa: ataques, pantallas por rol y velocidad

- **Estado:** hecha y probada en local
- **Pedido del dueño:** 25-dic-2026 («auditar todo el proyecto… que no nos puedan tumbar… que vaya
  full rápido… incluso la pantalla del televisor»)
- **Backend:** SPEC-57 (hecha y probada en local; sin commit)

## Cómo se probó

Contra copias de la base, con la API y el Frontend compilados. Nada tocó los datos del dueño.

- **Permisos:** 243 rutas con 10 identidades (sin sesión, llave falsa, dueño, administrador, otro
  negocio, admisionista, portero, médico, televisor e integración).
- **Cruces entre negocios:** otro administrador usando los id del hospital, por la dirección y por
  el cuerpo.
- **Entradas raras:** 14 493 peticiones con nulos, fechas imposibles, textos enormes y campos de más.
- **Ataques:** Excel y XML trucados, 1500 WebSocket sin llave, avalancha de canales en vivo, de
  códigos de televisor y de contraseñas, y subidas de 50 MB sin sesión.
- **Pantallas:** cada una con cada rol, en PC y celular, y el camino completo por la interfaz
  (crear, citar, llegar, llamar, televisor) con el médico y el televisor abiertos a la vez.
- **Volumen:** un año de un hospital de 600 pacientes al día (219 000 citas y turnos).

## Lo que se corrigió en el Frontend

### Seguridad

- **Los intentos fallidos de cualquiera frenaban a todos los hospitales.** Para el Backend, todos los
  ingresos venían del servidor del Frontend. Ahora se le pasa la dirección que escribe nginx
  (`lib/backend/servidor.ts`), y el freno alcanza solo a esa red.
- **Se recibían archivos de quien no tenía sesión y cuerpos sin tope.** Cada ruta tiene el suyo
  (`lib/seguridad/tamano-de-la-peticion.ts`): 413 si no cabe, 401 si es un archivo sin sesión.
- **Las integraciones no pasaban por el dominio.** `/api/v1/integration/*` llega a la API con su
  llave y sin cookies.
- **Una contraseña mala dejaba la pila completa en el registro:** probar contraseñas llenaba el
  disco. Queda una línea.
- **nginx rehecho** para las rutas de hoy (`deploy/nginx/`): topes por tipo de ruta, canales en vivo,
  integraciones, y sin mostrar la documentación ni la dirección interna de la API. La guía es
  [despliegue.md](../despliegue.md).

### Pantallas

- **Profesionales:** el médico recién creado no aparecía al buscarlo. Quien escribe un nombre lo
  encuentra, atienda hoy o no.
- **Turnos en curso, en el celular:** el nombre quedaba en «A…». El lugar baja a otro renglón.
- **Tarjetas de cifras, en el celular:** el título y el detalle ya no se cortan.
- **Televisor vertical:** la pantalla de vincular salía diminuta, y en un celular en blanco.
- **Médico:** la confirmación decía «08:00»; dice «8:00 a. m.», como el resto.
- **«Hay demasiadas entradas a la vez»** tiene su mensaje: antes parecía una contraseña mala.
- **La pestaña del navegador no tenía ícono:** `icons` en `app/layout.tsx` anulaba `app/icon.svg`.

### Velocidad

- Al abrir una pantalla, tres partes pedían lo mismo con 5 a 20 ms de diferencia. Las lecturas
  iguales y simultáneas comparten una petición (`lib/api/lecturas-compartidas.ts`). Nunca se entrega
  algo viejo: guardar un cambio corta el reparto.
- Medido: primer dibujo entre 40 y 230 ms; lo diario responde en 3 a 30 ms con un año de datos.

## Decisiones

- **La protección fina no va por IP.** Un hospital sale a internet por una sola: los topes por IP son
  altos y lo estricto va por cuenta, por equipo y por persona.
- **Next sigue leyendo un cuerpo que ya rechazó.** Quien corta la conexión es nginx, con los mismos
  números: se cambian juntos.
- Un ataque frena un minuto a la red de donde sale, también a quien tenga llave buena en esa red. Las
  demás redes no lo notan.

## Tareas

- [x] T-69.1 Leer lo delicado y armar el laboratorio.
- [x] T-69.2 Permisos, cruces, entradas raras y ataques.
- [x] T-69.3 Corregir la puerta (`proxy.ts`), el ingreso y nginx.
- [x] T-69.4 Recorrer cada pantalla por rol, en PC y celular, y corregir.
- [x] T-69.5 Televisor, médico y tiempo real.
- [x] T-69.6 Medir y mejorar la velocidad.
- [x] T-69.7 Repetir todo con el código final. 1515 pruebas, lint, tipos y compilación.
- [ ] T-69.8 `sudo nginx -t` con `turnos.conf` en la VPS: aquí no hay nginx y no se ha probado.
- [ ] T-69.9 Un televisor real en vertical.
