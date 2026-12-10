# SPEC-20 — Equipos bloqueados y cierres que no llegaron

Estado: en progreso (8-dic-2026). Alcance: `/admin/equipos-bloqueados`, el
aviso de bloqueos del panel (`AvisoBloqueosDePin`), "Turnos en curso"
(`/admin/turnos`) y "Siguiente" del consultorio (`/consultorio`).
Contrato con el Backend: su SPEC-17 (equipos bloqueados y cierres que no
llegaron).

## Problema

"Equipos bloqueados", el aviso del panel y el aviso de cierres usaban rutas
del monolito (`/api/seguridad/bloqueos-de-pin`, `/api/turnos/cierres-sin-registrar`)
que el Backend real no tiene. El consultorio nuevo (SPEC-19) no guardaba
"Atendido" / "No se presentó" si se caía la red, y "Siguiente" no le contaba
al Backend lo pendiente.

## Propuesta

### Equipos bloqueados (solo ADMIN, JWT del personal)

1. `GET /blocked-devices` al abrir y cada 20 s. Una tarjeta por bloqueo, el
   más nuevo arriba: `device` y "Navegador {code}" en monoespaciado, `location`
   en etiqueta por `network` (`local` gris, `probable` verde, `outside` ámbar,
   `unknown` gris), "Último en entrar aquí: {identification}", pista "Los PIN
   se parecían al de {looksLike}" con "Es una pista, no una prueba",
   "Bloqueado hasta las HH:MM" con cuenta regresiva; en cero sale sola.
2. Desbloquear con confirmación → `POST /blocked-devices/{id}/unlock`. 200 →
   quita la tarjeta y "Equipo desbloqueado". 404 → muestra `message` y quita
   la tarjeta. 400 → muestra `message` y relee. 403 → "No tienes acceso".
3. Historial: `GET /blocked-devices/history?hours=&limit=100`, selector 24 h,
   72 h (por defecto) y 7 días. Pestañas **Bloqueos** (tabla de `history`) e
   **Intentos** (una fila por `key`, por `lastAttempt`, con filtro local por
   código o IP de hasta 45 caracteres). Pie: "El historial se borra si el
   servidor se reinicia."
4. El aviso del panel (`AppShell`) lee la misma ruta y desbloquea igual.

### Cierres que no llegaron (Turnos en curso)

1. `GET /tickets/unrecorded-closes` al abrir y cada 30 s. Aviso ámbar con un
   renglón por aviso; sin avisos no se muestra nada.
2. "Ya lo revisé" → `DELETE /tickets/unrecorded-closes/{ticketId}` y se quita.

### Consultorio: cola sin red y `pendingCloses`

1. "Atendido" / "No se presentó" que fallan sin respuesta del servidor (o
   con 408/429/5xx) se guardan en la cola local (`lib/consultorio/cola-sin-red.ts`,
   `localStorage`, por médico) y se reintentan solos cada 10 s y al volver la
   red. Solo `ticketId`, tipo, código y hora: nunca nombre ni documento.
2. "Siguiente" manda `pendingCloses` (máx. 50) con lo que siga en la cola;
   sin cola, el campo no va.
3. Mientras haya pendientes, la pantalla lo dice ("N cierres esperan la
   conexión").

## Contrato

```
GET    /blocked-devices                    -> { blocks: Bloqueo[] }
POST   /blocked-devices/:id/unlock         -> { unlocked: true } | 404 | 400
GET    /blocked-devices/history?hours&limit -> { hours, history, attempts }
GET    /tickets/unrecorded-closes          -> { notices: Aviso[] }
DELETE /tickets/unrecorded-closes/:ticketId -> { dismissed: true }
POST   /doctor/tickets/next  { openTicketId, confirmedFor?, pendingCloses? }
       pendingCloses: [{ ticketId, type: 'attended'|'absent', queuedAt }] (máx. 50)
```

Tipos en `lib/contratos/seguridad.ts` y `lib/contratos/consultorio-del-medico.ts`.

## Tareas

- [x] T-20.1 Adaptador puro `lib/seguridad/equipos-bloqueados.ts` (+ pruebas).
- [x] T-20.2 Página "Equipos bloqueados" y aviso del panel contra `/blocked-devices`.
- [x] T-20.3 Aviso de cierres en "Turnos en curso" contra `/tickets/unrecorded-closes`.
- [x] T-20.4 Cola sin red del consultorio y `pendingCloses` en "Siguiente".
- [ ] T-20.5 Prueba final por el túnel (pasos 1-5 de la guía del Backend).
  **Falta:** la contraseña de `admin` y el PIN de un médico.

## Criterios de aceptación

1. Un operador no ve la sección; la ruta responde 403 y se dice "No tienes acceso".
2. La tarjeta de un bloqueo se va sola al vencer y al desbloquear.
3. Con un cierre pendiente de más de 10 min, "Siguiente" lo reporta y el
   aviso sale en "Turnos en curso"; "Ya lo revisé" lo quita.
4. `npm run verify` en verde.

## Fuera de alcance

- Bloqueos de televisores (el Backend solo reporta `gate: "doctor"`).
- Contador en la campana del menú.

## Riesgos

- Todo vive en memoria del Backend: tras un reinicio el historial sale vacío.
