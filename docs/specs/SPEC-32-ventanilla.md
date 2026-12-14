# SPEC-32 — Entregar turno y Ventanilla (filas por orden de llegada)

Estado: en progreso (conectada; falta la prueba por el túnel con `admin` y dos operadores).
Origen: SPEC-28 del Backend.

## Qué

Dos pantallas nuevas en el grupo **Atención** del menú, para los servicios con
`queueMode: "SHARED"` (caja, facturación, SIAU…):

- **Entregar turno** (`/operador/entregar-turno`, llave `walk-in`): un botón
  grande por servicio (`GET /api/walk-in-tickets/services`) con cuántos
  esperan. Al tocarlo, `POST /api/walk-in-tickets { serviceId }` y se imprime el
  comprobante (mismo componente que la llegada, SPEC-18: sin médico ni hora de
  cita, "N personas antes" con `ahead`). El botón queda apagado mientras va la
  petición (cada `POST` crea un turno). Lista "Entregados hace poco" con
  "Reimprimir" (`GET /api/tickets/:id/receipt`). Lista vacía: "No hay
  servicios de ventanilla. Créalos en Servicios con modo de fila 'Ventanilla'".
- **Ventanilla** (`/operador/ventanilla`, llave `counter`): el funcionario elige
  servicio y ventanilla (`GET /api/counter/options`); la elección se guarda en
  `localStorage` del equipo y se ofrece al volver; "Cambiar ventanilla".
  Pantalla: `GET /api/counter?serviceId&officeId` → `waiting` (anónimos) y
  `open` en grande ("Atendiendo: CAJ-001").
  Botones (siempre con `openTicketId` = el `open` a la vista o `null`):
  Llamar siguiente (`POST /counter/next`), Repetir
  (`POST /counter/tickets/:id/repeat { timesCalledSeen }`), Atendido
  (`/attended`), No se presentó (`/absent`). Todos apagados mientras hay una
  petición en vuelo.
- En vivo: canal del personal (`/api/realtime/stream`, SPEC-21). Relee con
  `queue.changed` de su servicio y `professionalId: null`, `ticket.called`,
  `office.freed`, `day.changed` y al reconectar sin estar al día.

### Errores

- `404` al llamar ("No hay pacientes en espera."): aviso suave, no fallo.
- `409 stale_screen`: se pone `openTicket` como `open` y se relee.
- Otro `409` al llamar ("Ventanilla 1 lo está usando…"): aviso con "Cambiar ventanilla".
- `409` al repetir/cerrar, `403`, `400`: el `message` del Backend tal cual y se relee.

### Permisos

Llaves del Backend `walk-in` → `/operador/entregar-turno`, `counter` →
`/operador/ventanilla` (`RUTA_DE_LA_LLAVE`). El administrador las ve siempre.
Las dos casillas salen en Usuarios (grupo Atención). Usuarios aún guarda por
las rutas del monolito (T-03.2): hasta pasarlo a `/api/users`, las casillas se
marcan en el Backend.

### Cartelera y voz

Nada nuevo: el llamado de una ventanilla llega como una casilla más.

## Dónde

Contrato `lib/contratos/ventanilla.ts`; traducción pura `lib/ventanilla/backend.ts`
(pruebas `tests/ventanilla.test.mjs`); `app/operador/entregar-turno/*`,
`app/operador/ventanilla/*`; impresión `components/ventanilla/imprimir-comprobante.ts`;
`VentanaDelComprobante` de `components/citas/ComprobanteDeLlegada.tsx` acepta
comprobantes sin médico ni hora.

## Tareas

- [x] T-32.1 Contrato, traducción y pruebas.
- [x] T-32.2 Entregar turno con impresión y reimpresión.
- [x] T-32.3 Ventanilla con elección guardada, botones y canal en vivo.
- [x] T-32.4 Menú, llaves `walk-in` y `counter`, casillas en Usuarios.
- [x] T-32.6 Ventanilla rediseñada: turno en grande, «Sigue en la fila», fila con tiempos por color, atajos S/R/A/N y muestra en `/muestra-ventanilla`.
- [x] T-32.7 Fila en pestañas En espera / Atendidos (lo cerrado hoy desde este equipo, guardado en el equipo).
- [ ] T-32.5 Prueba final de la guía del Backend (pasos 1-7: Caja con Ventanilla 1 y 2,
  dos operadores, CAJ-001…003 con "2 antes", dos navegadores en vivo, llamados a la vez,
  "lo está usando", Repetir/Atendido/No se presentó).

## Decisiones abiertas

- D-1: ¿imprimir solo al entregar o preguntar antes? Hoy imprime al entregar.
