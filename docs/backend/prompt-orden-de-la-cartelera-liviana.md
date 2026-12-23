# Prompt para el Backend: la cartelera liviana, del 1 al 10 (SPEC-63)

## Qué cambió y por qué

El dueño pidió que el televisor muestre los consultorios siempre por su número: 1, 2, 3, 5… y, si
llaman en el 4, entre el 3 y el 5. Si no, los pacientes se pierden.

La cartelera completa (Frontend) ya lo hace. La liviana, `src/tv-lite/page/app.js`, ordena por el
texto de la franja, así que primero va el servicio: «CONSULTA EXTERNA 9» sale antes que
«ODONTOLOGIA 5». Dos televisores de la misma sala mostrarían órdenes distintos.

Ninguna ruta ni respuesta cambia: `officeNumber`, `place` y `roomId` ya llegan en cada casilla.

## Qué se pide

1. **`called(slots)` ordena primero por el número de la puerta** (obligatorio). El archivo va sin
   compilar, en ES5:

   ```js
   /** Más allá de cualquier puerta (1 a 999). */
   var NO_NUMBER = 1000000;

   /** «Consultorio 4B» sigue siendo el 4; «Rayos X 2» no es el 2. */
   function doorOf(slot) {
     if (slot.roomId) return NO_NUMBER;
     if (typeof slot.officeNumber === 'number') return slot.officeNumber;
     var own = OFFICE.exec(trim(slot.place || slot.officeName));
     return own ? Number(own[1]) : NO_NUMBER;
   }
   ```

   Y en el `sort`, antes de lo que ya compara:

   ```js
   return (a.roomId ? 1 : 0) - (b.roomId ? 1 : 0) ||
     doorOf(a) - doorOf(b) ||
     compare(placeOf(a), placeOf(b)) ||
     compare(a.place, b.place) ||
     compare(a.professionalName, b.professionalName) ||
     compare(a.seat, b.seat);
   ```

   Quedan: consultorios con número, consultorios sin número por nombre y, al final, las ventanillas
   de admisiones (`roomId`).

2. **Con un solo turno, que la tarjeta use toda la altura** (recomendado). `plan()` pone al menos 2
   filas en una columna (`cols === 1 ? 2 : 3`), así que queda media pantalla vacía.

## Qué no tocar

- El recorrido: de arriba abajo, primero la columna izquierda.
- Las rutas, la voz y el orden en que se anuncian los llamados (`toSay`), que va por hora.

## Pruebas

En `tv-lite.spec.ts`:

- Casillas 10 (Odontología), 5 (Odontología), 1, 3, 2 y 9 (Consulta externa) → 1, 2, 3, 5, 9, 10.
- Se agrega la 4 → queda entre la 3 y la 5.
- `officeNumber: null` con «Obstetricia» y una ventanilla con `roomId` → van al final, en ese orden.
- `officeNumber: null` con «Consultorio 4B» → en el lugar del 4.

## Qué devolver

Qué cambió, si algo quedó distinto a lo de arriba y el resultado de las pruebas.
