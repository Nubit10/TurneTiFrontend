# Prompt para el Backend: nombre del consultorio en la pantalla

Copia todo lo que sigue y pásalo al Backend.

---

Trabajas en el Backend de Turnetix (API DigiTurno). Lee primero las instrucciones y las specs del proyecto. Escribe una spec para este cambio antes de programar.

## Decisión del dueño

Un consultorio se puede mostrar al paciente con su **número** («CONSULTA EXTERNA 2») o con un **nombre** («Obstetricia»). El número es opcional.

## El problema

Hoy, según tu guía, `effectiveNumber` es el número escrito a mano (`number`) o, si no hay, el que sale del nombre.

- «Obstetricia», sin número: el televisor muestra «Obstetricia». Funciona.
- «CONS 05 - OBSTETRICIA»: siempre sale el 5, aunque `number` sea `null`. No hay forma de mostrar solo «Obstetricia».

Cambiarle el nombre no es la solución: la agenda que se carga trae el nombre original, y el consultorio se podría duplicar. Confírmame cómo reconoces el consultorio al cargar la agenda (XML, Excel, conector e integraciones).

## Qué ya hizo el Frontend

- La ventana del consultorio tiene «Nombre», «Número (opcional)», «Servicio» y «Sala de espera», con una vista previa de lo que ve el paciente.
- Usa `GET /api/offices`, `POST /api/offices` y `PATCH /api/offices/:id` como están hoy. Nada se rompe mientras haces este cambio.
- Cuando entregues, agregará el campo «Nombre en la pantalla».

## Cambios

### 1. Campo nuevo `screenName` en los consultorios

`screenName: string | null`. Es el nombre que ve y oye el paciente. `null` significa que todo sigue como hoy.

- Agrégalo a `GET /api/offices` y `GET /api/offices/:id`.
- Acéptalo en `POST /api/offices` y `PATCH /api/offices/:id`. En `PATCH`, si no viene, no se toca; `null` o texto vacío lo quita.
- Validación: sin espacios al inicio ni al final, máximo 40 caracteres y al menos una letra. Si falla, `400` con `message` en español.
- En un puesto de admisión no aplica: `400`, igual que con `roomId`.
- La migración agrega la columna en `null` para todos los consultorios. No cambia ningún dato.

Ejemplo:

```json
PATCH /api/offices/:id
{ "screenName": "Obstetricia" }

200
{
  "id": "uuid",
  "name": "CONS 05 - OBSTETRICIA",
  "screenName": "Obstetricia",
  "number": null,
  "effectiveNumber": null,
  "label": "Obstetricia",
  "serviceId": "uuid",
  "roomId": "uuid",
  "isActive": true
}
```

### 2. Qué manda

En lo que ve u oye el paciente, el orden es:

1. `screenName`, si existe. Entonces **no** se envía número.
2. `number`, el escrito a mano.
3. El número que sale del nombre.
4. El nombre completo.

Con `screenName`, `effectiveNumber` es `null` y `label` es `screenName`. `number` se conserva guardado, por si después quitan el `screenName`.

### 3. Dónde se aplica

| Lugar | Con `screenName` |
| --- | --- |
| `GET /api/tickets/board`, `GET /api/screens/board` y el `slot` de `ticket.called` | `officeName` = `screenName` y `officeNumber` = `null` |
| Comprobante (`receipt` y `GET /api/tickets/:id/receipt`) | `office` = `screenName` y `officeNumber` = `null` |
| Voz (`voice.text`, vista previa, prueba y audio) | Dice el `screenName`, sin «número» |

En la voz, lo escrito en `officeSaidAs` para ese consultorio sigue mandando sobre `screenName`.

### 4. Dónde no se aplica

El panel, las citas, la vista del médico, el historial, los reportes y las estadísticas siguen usando `name`. El personal necesita el nombre original.

### 5. La carga de la agenda no lo borra

- El consultorio se reconoce como hoy, nunca por `screenName`.
- Cargar la agenda, sincronizar el conector o llamar a `PUT /api/v1/integration/catalog/offices/:key` no cambia ni borra `screenName`.

### 6. Crear el consultorio en una sola petición

Hoy `POST /api/offices` no recibe `number` ni `roomId`. El Frontend crea el consultorio y luego hace un `PATCH`. Si el segundo paso falla, queda creado a medias.

- Acepta `number`, `roomId` y `screenName` en `POST /api/offices`, todos opcionales y con las mismas validaciones del `PATCH`.
- Si algo es inválido, no se crea nada.
- Las peticiones de hoy, sin esos campos, siguen funcionando.

### 7. En vivo

Al cambiar `screenName`, `number`, `name` o `serviceId`, avisa por el canal del personal y por el de los televisores (`board.changed`), para que la pantalla se actualice sin recargar. Si ya lo haces, dímelo.

## Permisos

Los mismos de hoy para editar consultorios. Un consultorio de otro negocio responde `404`.

## Pruebas mínimas

1. Un consultorio sin `screenName` responde igual que antes en la cartelera, la voz y el comprobante.
2. «CONS 05 - OBSTETRICIA» con `screenName: "Obstetricia"`: la cartelera trae `officeName: "Obstetricia"` y `officeNumber: null`, y la voz dice «Obstetricia» sin el 5.
3. Con `screenName` y `number: 7`: sale solo el `screenName`. Al quitarlo, vuelve a salir el 7.
4. Cargar otra vez la agenda con «CONS 05 - OBSTETRICIA»: no crea otro consultorio y conserva el `screenName`.
5. `screenName` con 41 caracteres, o solo con números: `400` con `message` en español.
6. `POST /api/offices` con `number`, `roomId` y `screenName`: queda todo guardado. Con un `roomId` que no existe, no se crea nada.
7. Al cambiar el `screenName`, el televisor recibe el aviso.
8. Con `officeSaidAs` para ese consultorio, la voz dice lo de `officeSaidAs`.

## Qué me debes entregar

Un prompt para el Frontend, listo para copiar, con:

1. Qué cambió, ruta por ruta, con el cuerpo de la petición y de la respuesta en JSON.
2. Los errores nuevos, con su estado HTTP y su `message`.
3. Los eventos del canal en vivo que cambiaron.
4. Cómo reconoces el consultorio al cargar la agenda.
5. Los pasos para probarlo.
6. Lo que hayas decidido distinto a este documento, y por qué.
