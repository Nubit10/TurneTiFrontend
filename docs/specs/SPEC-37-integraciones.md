# SPEC-37 — Integraciones y guía para desarrolladores

Estado: en progreso (conectada; falta la prueba por el túnel con `admin`).
Origen: SPEC-32 del Backend («Integraciones: panel de conexiones y página
pública para desarrolladores»). Aquí es SPEC-37 porque SPEC-32 ya es Ventanilla.

## Qué

1. **Integraciones** (`/admin/integraciones`, grupo Sistema, solo el ADMIN:
   `soloAdministrador`; también desde Ajustes → Sistema). Las conexiones con
   las que el sistema del negocio (Salud Plus u otro) entra a DigiTurno:
   llave, permisos y webhook opcional.
   - `GET|POST /api/integrations`, `PATCH|DELETE /api/integrations/:id`,
     `POST …/rotate-key`, `POST …/rotate-secrets { which }`, `POST …/test`,
     `GET …/deliveries?status&limit=50&offset`, `POST …/deliveries/:id/retry`.
   - Tarjeta: nombre, Activa/Apagada (`PATCH { isActive }`), `keyPrefix…` con
     candado, permisos en palabras, uso ("En uso — hace 3 min" < 1 h, "Sin uso
     todavía", "Último uso: …"), WebSocket conectado (n), estado del webhook
     (apagado tras 50 fallos con "Probar y reactivar", n fallos seguidos,
     funcionando). Menú ⋯: Editar, Probar webhook, Ver entregas, Rotar llave,
     Rotar secreto de entrada, Rotar secreto del webhook, Borrar.
   - Crear/editar: nombre, plantillas ("Solo mandar la agenda", "Agenda +
     recibir turnos", "Todo"), casillas por grupo, webhook solo con
     `events:read` (URL `https://` y eventos: Todos o por evento). Al editar
     solo va lo que cambió.
   - Secretos (al crear y al rotar): no se cierra con Escape ni clic afuera
     (`Modal sinCerrar`); copiar cada valor, el id de la conexión, descargar
     `.env` armado en el navegador (`DIGITURNO_API_URL` = `baseUrl` del
     manifiesto), "Ya los guardé" habilita "Listo". Los valores solo viven en
     el estado del componente: nada en `localStorage` ni en la consola.
   - Rotar pide confirmación ("dejará de funcionar de inmediato"). Borrar pide
     escribir el nombre exacto.
   - Entregas: Todas · Pendientes · Fallidas · Entregadas, 50 por página,
     "Reintentar" en PENDING y FAILED, relee cada 15 s con la pestaña a la vista.
   - Errores: el `message` del Backend tal cual.
2. **Guía para desarrolladores** (`/desarrolladores`, pública, sin el marco del
   panel). Carga una vez `GET /api/v1/integration/spec` (por `proxy.ts`, sin
   token) y pinta todo con él: inicio y lo que se necesita, privacidad, vías,
   autenticación, el sobre, comandos (pestañas REST / Webhook / WebSocket con
   el ejemplo armado desde `rest` y `data`), eventos (filtro y sobre
   completo), recibir eventos (webhook, WebSocket, consulta), permisos,
   errores (buscador), límites, reglas y Swagger/OpenAPI. Índice fijo (menú en
   celular), anclas, tema claro/oscuro y "curl · JavaScript · Python"
   recordados en el navegador.
   Rediseño (T-37.6, pedido del dueño, al estilo de la referencia Scalar de
   Salud Plus): barra lateral fija con el logo (versión blanca
   `turnetix-logo-oscuro.png` en tema oscuro), buscador Ctrl K / "/"
   (`lib/integraciones/guia.ts`, sin tildes), índice por grupos (Primeros
   pasos, Conceptos, Comandos y Eventos uno por uno con su método, Recibir
   eventos, Referencia), migas arriba y estado de la API abajo. Secciones a dos
   columnas: texto a la izquierda, código fijo a la derecha. Cada comando y
   evento tiene su sección con la tabla "Campos" armada desde `data`.
   Si el manifiesto no llega, la guía se lee igual (introducción, cómo
   funciona, inicio rápido, vías, autenticación, el sobre, recibir eventos):
   un aviso arriba con "Reintentar" y cada lista del servidor muestra su
   lugar con "Reintentar".

Lógica pura: `lib/integraciones/panel.ts` y `lib/integraciones/manifiesto.ts`
(contrato `lib/contratos/integraciones.ts`; 10 pruebas).

Se suma SPEC-42: pestaña «Traer la agenda» (el conector del Backend).

## Tareas

- [x] T-37.1 Contrato, lógica pura y pruebas.
- [x] T-37.2 Panel: lista, crear con secretos y `.env`, editar, apagar, rotar, borrar.
- [x] T-37.3 Probar webhook y entregas.
- [x] T-37.4 `/desarrolladores` con el manifiesto (visto con un manifiesto de
      ejemplo en el navegador; sin el Backend real).
- [x] T-37.6 Rediseño de `/desarrolladores` (barra lateral, buscador, dos
      columnas, legible sin el Backend, logo en tema oscuro). Visto sin el
      manifiesto; falta que el dueño lo revise con el Backend conectado.
- [ ] T-37.5 Prueba por el túnel (pasos 1-10 de la guía del Backend).
      **Falta:** la contraseña de `admin` y el túnel en `TURNOS_API_URL`.
