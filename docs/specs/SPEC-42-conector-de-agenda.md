# SPEC-42 — Traer la agenda del sistema del negocio (conector)

Estado: en progreso (13-dic-2026).
Origen: SPEC-34 del Backend («Conector con el sistema del negocio»). Aquí es
SPEC-42 porque SPEC-34 ya es Salas. Se suma a SPEC-37 (Integraciones).

## Qué

Hay sistemas que no saben mandar la agenda. Para esos, DigiTurno entra a su
sistema con las credenciales del negocio, pide la agenda cada N minutos y la
carga sola. Uno por negocio. Se configura en un formulario.

1. **Dónde.** Integraciones (`/admin/integraciones`, solo el ADMIN) gana dos
   pestañas: «Conexiones» (lo de SPEC-37) y «Traer la agenda»
   (`?parte=agenda`). Necesita una conexión con `appointments:write`; si no
   hay, lo dice y ofrece crearla.
2. **Rutas.** `GET|PUT|DELETE /api/integration-connector`,
   `POST …/test` (no guarda), `POST …/sync` (409 si ya corre). 400 de `PUT`
   y `test` trae `{ field, message }`: el mensaje va junto a ese campo.
3. **Formulario en 4 bloques.**
   - Credenciales: tipo (`none`, `basic`, `bearer`, `header`, `login`,
     `oauth2`) y solo sus campos. Secretos en campos de contraseña vacíos,
     «Guardado ✓» si `secretsSet.x` y «Escribe uno nuevo para cambiarlo».
     Un secreto vacío no se manda.
   - Petición: método, URL con ayuda de marcadores (`{{date}}`,
     `{{dateFormatted}}`, `{{page}}`, `{{cursor}}` y las variables),
     cabeceras y variables clave/valor, cuerpo solo con POST, paginación.
   - Lectura: ruta de la lista, formato de fecha, una fila por campo de
     DigiTurno (obligatorios marcados; Hora obligatoria salvo `ISO`) y tabla
     de estados (su valor → Programada / Cancelada / Ignorar).
   - Calendario: cada cuántos minutos (5–60), de qué hora a qué hora, hoy u
     hoy y mañana, e interruptor Encendido.
   Botones: Probar (el formulario actual, sin guardar), Guardar, Sincronizar
   ahora (apagado mientras `state.running` o sin guardar) y Borrar (con
   confirmación).
4. **Resultado de Probar.** Recibidas / válidas / ignoradas / de otro día, las
   5 primeras como las entendió DigiTurno y los errores de lectura (`#índice`,
   id, campo, motivo). `ok: false`: el `error` en rojo.
5. **Estado.** «Última sincronización: hace 3 min ✓», «Falló: …» o
   «Detenida: …» (ámbar: la respuesta borraría más de la mitad de las citas
   del día y no se cambió nada), «Último éxito …» y por día: creadas,
   actualizadas, sin cambios, canceladas, con error (desplegable).
   Mientras corre, la página relee cada 3 s.
6. **Avisos.** `connector.changed { status, failures, message }` del canal del
   personal → `conector.cambiado`: en Integraciones, aviso (toast) y relectura.
   En el marco del panel, el administrador ve una franja si el conector falló
   3 veces seguidas o se detuvo (lee el `GET` al entrar y cada 5 min con la
   pestaña a la vista), con «Revisar» a `?parte=agenda`.

Lógica pura: `lib/integraciones/conector.ts` (contrato
`lib/contratos/conector-de-agenda.ts`).

## Tareas

- [x] T-42.1 Contrato, lógica pura y pruebas.
- [x] T-42.2 Pestaña «Traer la agenda»: formulario, Probar, Guardar,
      Sincronizar, Borrar y estado.
- [x] T-42.3 `connector.changed` en el canal y franja del administrador.
- [ ] T-42.4 Prueba por el túnel (pasos 1-5 de la guía del Backend).
      **Falta:** la contraseña de `admin`.
