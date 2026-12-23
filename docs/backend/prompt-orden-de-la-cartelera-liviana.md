# Prompt para el Backend: la cartelera liviana, del 1 al 10 (SPEC-63)

> **Hecho el 23-dic-2026** (SPEC-52 del Backend). Queda como historia.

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

2. **Que se vea como la completa** (recomendado): una lista que empieza arriba, hasta 5 turnos en
   una columna y desde 6 en dos (3 y 3, 4 y 3, 4 y 4…). Con 1, 2 o 3 turnos la tarjeta mide lo
   mismo, un tercio del alto. En `plan()` basta con que el mínimo de filas sea 3 también con una
   columna; hoy es 2 (`cols === 1 ? 2 : 3`) y con uno o dos turnos salen tarjetas de media pantalla:

   ```js
   var rows = Math.min(most, Math.max(3, Math.ceil(count / cols)));
   ```

   Ninguna tarjeta debe ocupar las dos columnas.

## Qué no tocar

- El recorrido: de arriba abajo, primero la columna izquierda.
- Las rutas, la voz y el orden en que se anuncian los llamados (`toSay`), que va por hora.

## Pruebas

En `tv-lite.spec.ts`:

- Casillas 10 (Odontología), 5 (Odontología), 1, 3, 2 y 9 (Consulta externa) → 1, 2, 3, 5, 9, 10.
- Se agrega la 4 → queda entre la 3 y la 5.
- `officeNumber: null` con «Obstetricia» y una ventanilla con `roomId` → van al final, en ese orden.
- `officeNumber: null` con «Consultorio 4B» → en el lugar del 4.

- `plan` con 1, 2 y 3 turnos en 1920×1080 → 1 columna y 3 filas; con 6 → 2 columnas y 3 filas.

## Qué devolver

Qué cambió, si algo quedó distinto a lo de arriba y el resultado de las pruebas.
