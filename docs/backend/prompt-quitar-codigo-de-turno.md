# Prompt para el Backend: quitar los códigos

Copia todo lo que sigue y pásalo al Backend.

---

Trabajas en el Backend de Turnetix (API DigiTurno). Lee primero las instrucciones y las specs del proyecto. Escribe una spec para este cambio antes de programar.

## Decisión del dueño

El sistema ya no maneja códigos ni números de turno (`C-001`, `CAJ-001`, `ADM-004`), ni prefijos de servicio. Siempre se llama al paciente por su **nombre**: televisor, voz, consultorio, ventanilla, admisiones, comprobante, historial y reportes.

**Los únicos códigos que las personas siguen usando son dos, y no se tocan:**
1. El PIN del médico (`JPG-482193`).
2. La vinculación del televisor (6 dígitos y QR).

Todos los demás códigos que vea o escriba una persona se quitan. También el código del negocio (`hospital-chinu`) y el código del navegador en Equipos bloqueados.

El registro de cada paciente en la fila sigue existiendo en la base de datos, porque de ahí salen el orden, el historial y los reportes. Se identifica con su `id`, que no se muestra a nadie.

## Hazlo en dos fases

El Frontend actual todavía usa `code`. En la cartelera, `code: null` significa «consultorio libre». Si quitas `code` de una vez, los televisores mostrarán todo vacío.

- **Fase 1 (ahora):** agrega lo nuevo y deja de exigir lo viejo. `code`, `nextCode`, `ticketCode` y `prefix` se siguen enviando igual que hoy. El Frontend actual debe seguir funcionando sin cambios.
- **Fase 2 (cuando el Frontend confirme que ya se actualizó):** quita los campos viejos.

No empieces la fase 2 sin esa confirmación.

## Fase 1: agregar

### 1. Servicios (`/api/services`)
- `prefix` pasa a ser opcional en `POST` y `PATCH`. Sin `prefix`, el servicio se crea bien.
- Quita la regla de prefijo único para los servicios que no lo tengan.
- Mientras exista `code`, genera uno interno para esos servicios, para que `code` nunca llegue vacío en un turno activo.

### 2. Entregar turno (`POST /api/walk-in-tickets`)
Hoy solo recibe `{ serviceId }`, así que un turno de ventanilla no tiene nombre. Es el cambio más importante.
- Acepta `{ serviceId, firstName, lastName }`, con las mismas validaciones que `POST /api/admissions/tickets`.
- En la fase 1 los nombres son opcionales, porque el Frontend actual no los manda. En la fase 2 son obligatorios.
- Si esa persona ya espera hoy en ese servicio, responde como en admisiones: `409 { code: "already_waiting", message, ticket }`, y acepta `confirmDuplicate: true` para registrarla de todos modos.
- Guarda el nombre en el turno.

### 3. Ventanilla (`/api/counter`)
- Agrega `patientName` a cada elemento de `waiting`, a `open`, y a `ticket`, `closed` y `openTicket` en las respuestas de `next`, `repeat`, `attended`, `absent` y en el 409 `stale_screen`.
- Un turno viejo sin nombre lleva `patientName: null`.

### 4. Cartelera (`GET /api/tickets/board`, `GET /api/screens/board` y el `slot` de `ticket.called`)
- Agrega `ticketId: string | null` a cada casilla. `null` significa consultorio libre. Reemplaza a `code` para saber si está ocupado y si el llamado es otro.
- En un turno de ventanilla, `patientName` viene **siempre**, igual que ya pasa en los puestos de admisión.
- En los consultorios, `patientName` también viene siempre que haya alguien llamado: el nombre es ahora la única forma de llamar a la persona.
- `documentLast4`, `program` y `specialty` siguen igual: solo si una columna activa los pide.

### 5. Comprobante (`GET /api/tickets/:id/receipt` y el `receipt` de las respuestas)
- `patientName` debe venir también en los turnos de ventanilla.

### 6. Avisos de cierres sin registrar (`GET /api/tickets/unrecorded-closes`)
- Agrega `patientName` a cada aviso. Hoy solo se reconoce por `code`.

### 7. Mensajes de error
- Ningún `message` debe nombrar un código ni un número de turno. Habla del paciente por su nombre: «Ana Pérez ya fue llamada».

### 8. Orden de las filas
- Si alguna consulta ordena o desempata por `code`, cámbialo: hora de la cita o de llegada según la regla actual, y luego `id`.

### 9. Código del negocio (`business.code`, `businessCode`)
- Hoy lo piden las entradas viejas: el PIN de médico de 6 dígitos y el PIN de televisor de 3 dígitos. Las dos ya vencen el 28-dic-2026. Mantén esa fecha y dime cuántos médicos y televisores siguen usándolas.
- `GET /api/brand/logo/:codigo` recibe ese código. Dime si alguna pantalla lo necesita todavía. Si hace falta, ofrece la misma ruta con el `id` del negocio.

## Fase 2: quitar (tras la confirmación del Frontend)

1. **Servicios:** quita `prefix` de `/api/services`, `/api/walk-in-tickets/services`, `/api/counter/options` y `/api/counter`.
2. **Turnos:** quita `code` de ventanilla, admisiones, consultorio del médico (`desk`, sus acciones y el 409 `confirm_call`), llegada, comprobante, cierres sin registrar y reportes. Quita también `nextCode` de la cartelera y del canal, y `ticketCode` de citas e historial.
3. **Reportes:** quita el filtro `code` de `GET /api/reports/tickets`.
4. **Columnas de la cartelera (`/api/settings/board`):** quita el campo `code` de `fields` y de los valores aceptados.
   - Migra lo guardado: borra la columna `code` y, si `patient` estaba apagada o no existía, enciéndela.
5. **Voz (`/api/settings/voice`):** quita la pieza `code` de `pieceOptions` y de los valores aceptados.
   - Migra lo guardado: borra `code` de `pieces`. Si no queda `patient`, agrégala de primera.
   - Revisa que la vista previa y la prueba no digan ningún código.
6. **Entregar turno:** `firstName` y `lastName` pasan a ser obligatorios.
7. **Código del negocio:** después del 28-dic-2026, quita las entradas viejas con `businessCode`, `GET /api/brand/logo/:codigo` y `code` de `business` en las respuestas. No lo hagas mientras quede un médico o un televisor que entre así.
8. **Equipos bloqueados (`/api/blocked-devices` y `/history`):** quita `code` del navegador. El equipo se reconoce por `device`, `network`, `location`, `identification`, `looksLike` y `enteredAfter`. El bloqueo por equipo debe seguir funcionando igual por dentro.
9. **Base de datos:** quita la generación del consecutivo. Haz una copia de seguridad antes de borrar las columnas `prefix` y `code`. Los turnos viejos conservan el resto de su historial.

## API de integraciones (`/api/v1/integration`)

La usan sistemas externos, así que revísala aparte:
- El comando de sacar turno de ventanilla (`walk-in:write`) debe aceptar `firstName` y `lastName`, con las mismas dos fases.
- Si los eventos o respuestas llevan el código del turno, agrega `ticketId` en la fase 1 y quita el código en la fase 2.
- **No** agregues el nombre del paciente a los eventos ni a los webhooks: hoy no llevan datos del paciente y debe seguir así.
- Actualiza `/spec`, `openapi.json` y los ejemplos.
- Antes de la fase 2, dime si alguna integración activa usa el código.

## No tocar

- El PIN del médico (`JPG-482193`).
- La vinculación del televisor (6 dígitos y QR).

Aparte, conserva el campo técnico `code` de los errores (`stale_screen`, `confirm_call`, `already_waiting`, `screen_not_linked`…). No es un código para personas: nadie lo ve. El Frontend lo usa para saber qué pasó, por ejemplo cuando dos personas llaman al mismo tiempo.

## Privacidad

- El nombre no se escribe en los logs ni va en las URL.
- Respeta los permisos actuales de cada ruta.

## Pruebas mínimas

1. Crear un servicio sin `prefix` responde 201.
2. Entregar un turno con nombre: el nombre sale en la fila, en el llamado, en el televisor, en la voz y en el comprobante.
3. Registrar dos veces a la misma persona responde 409 `already_waiting`; con `confirmDuplicate: true`, 201.
4. En la cartelera, un consultorio libre trae `ticketId: null` y uno ocupado trae `ticketId` y `patientName`.
5. Fase 1: las peticiones de hoy (`{ serviceId }` sin nombre, `prefix` incluido) siguen funcionando y `code` se sigue enviando.
6. Fase 2: ninguna respuesta trae `code` de turno, `nextCode`, `ticketCode` ni `prefix`.
7. Fase 2: un negocio que tenía la columna y la pieza de voz `code` queda con `patient` tras la migración.
8. Fase 2: `/api/blocked-devices` no trae `code`, y bloquear y desbloquear un equipo sigue funcionando.
9. En las dos fases: el PIN del médico y la vinculación del televisor funcionan igual que hoy.

## Qué me debes entregar

Al terminar **cada fase**, escribe un prompt para el Frontend, listo para copiar, con:
1. Qué cambió, ruta por ruta, con el cuerpo de la petición y de la respuesta en JSON.
2. Qué campos son nuevos, cuáles se quitaron y cuáles quedan por quitar.
3. Los errores nuevos, con su estado HTTP, `code` y `message`.
4. Los eventos del canal en vivo que cambiaron.
5. Los pasos para probarlo.
6. Lo que hayas decidido distinto a este documento, y por qué.
