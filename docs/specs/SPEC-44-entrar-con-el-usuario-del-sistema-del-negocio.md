# SPEC-44 — Entrar con el usuario del sistema del negocio

Estado: retirada (24-dic-2026) por la SPEC-65: solo se entra con cuentas de Turnetix.
Origen: SPEC-33 del Backend («Entrar con el usuario del sistema del
negocio»). Aquí es SPEC-44 porque SPEC-33 ya es Estadísticas. Se suma a
SPEC-37 (Integraciones), SPEC-42 (conector) y SPEC-39 (Usuarios).

## Qué

El personal puede entrar a DigiTurno con el usuario y la contraseña que ya
tiene en el sistema del negocio (Salud Plus, un ERP…). El administrador
configura una vez cómo se valida («API de login») y marca qué cuentas validan
afuera. La pantalla de login no cambia; el rol y las secciones siguen siendo
de DigiTurno.

1. **Login.** `POST /api/auth/login` igual. **503** (el otro sistema no
   respondió, respondió con error o su inicio de sesión está apagado): se
   muestra el `message` del Backend tal cual, nunca «contraseña incorrecta».
   `lib/auth.ts` lo pasa en el `code` de Auth.js (`sistema_del_negocio:` +
   mensaje, hasta 240 caracteres) y `lib/auth-ingreso.ts` lo lee. Un 503 sin
   `message` sigue siendo «el servidor del sistema no responde». La respuesta
   trae `authSource` (`LOCAL | EXTERNAL`) y `externalUsername`; la sesión
   guarda `entraCon`.
2. **Mi cuenta.** Con `entraCon === 'EXTERNAL'` no sale «Cambiar mi
   contraseña»: «Tu contraseña se cambia en {sistema}.» El nombre sale de
   `GET /api/identity-provider` (el administrador tiene `integrations`); si
   no se puede leer, «en el sistema del negocio».
3. **Integraciones → «Inicio de sesión»** (`?parte=inicio`).
   `GET|PUT /api/identity-provider`, `POST …/test { username, password }`
   (prueba **lo guardado**; 429 tras 20 en 10 min). 400 del `PUT` con
   `{ field, message }`: junto a su campo. Formulario en bloques:
   - Sistema: nombre (`displayName`) e interruptor `isActive`.
   - Petición: URL, formato (JSON / formulario), cuerpo con botones para
     insertar `{{username}}` y `{{password}}` (en JSON entre comillas) y
     «Usar plantilla», cabeceras fijas y cabeceras secretas («Guardada ✓»
     para las de `secretHeaders`; escribir otra o quitarla).
   - Cómo saber que entró: códigos de éxito (de fábrica 200) y, opcional,
     ruta + valor.
   - Opcional: ruta al nombre, ruta al estado + valor(es) de «activa», tiempo
     máximo en segundos (1–15, de fábrica 8).
   - Probar (a la derecha): usuario y contraseña de prueba; muestra «Entraría»
     o el motivo, código, tiempo, nombre y si está activa. Con `unavailable`:
     «El sistema no respondió bien: el personal vería un error y no podría
     entrar.» La contraseña se borra al terminar. Apagado con cambios sin
     guardar («Guarda primero»).
4. **Usuarios.** «¿Cómo entra?»: «Contraseña de DigiTurno» o «Usuario de
   {sistema}». Con EXTERNAL no hay contraseña y sale «Usuario en {sistema}»
   (opcional). Sin proveedor (`provider: null`) la opción va apagada con un
   enlace a Integraciones. Al pasar de EXTERNAL a LOCAL la contraseña es
   obligatoria. En la lista, «Entra con {sistema}». Los 400 se muestran tal
   cual. `authSource` y `externalUsername` en `POST|PATCH /api/users` (LOCAL
   sin `externalUsername`; EXTERNAL sin `password`).

Lógica pura: `lib/integraciones/inicio-de-sesion.ts` (contrato
`lib/contratos/inicio-de-sesion-externo.ts`) y `lib/usuarios/backend.ts`.

## Tareas

- [x] T-44.1 Contrato, lógica pura y pruebas.
- [x] T-44.2 Login con el 503 del Backend y `entraCon` en la sesión.
- [x] T-44.3 Mi cuenta sin contraseña para EXTERNAL.
- [x] T-44.4 Pestaña «Inicio de sesión» en Integraciones.
- [x] T-44.5 Usuarios: «¿Cómo entra?» y etiqueta en la lista.
- [ ] T-44.6 Prueba por el túnel (pasos 1-5 de la guía del Backend).
      **Falta:** la contraseña de `admin` y un servidor de prueba de login.
