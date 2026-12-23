# Prompt para el Backend: la cartelera ya no muestra la columna «Servicio» (SPEC-24, T-24.11)

> **Hecho el 23-dic-2026** (SPEC-52 del Backend). Queda como historia.

## Qué cambió y por qué

En el televisor, bajo el nombre del paciente salía «C. EXT.» u «ODONT.». Sobraba: la franja de
arriba ya dice el lugar («CONSULTA EXTERNA 1», «ODONTOLOGIA 2»). El Frontend retiró la columna
`service`: no la pinta, no la ofrece en Ajustes y no la manda en `PUT /api/settings/board`.
También quitó «Columna Servicio» de cada televisor, así que ya no manda `presentation`.

No es urgente: el Frontend ya funciona así con el Backend de hoy.

## Qué se pide

1. **`serviceName` siempre completo** en las casillas de `GET /api/tickets/board`,
   `GET /api/screens/board` y el evento `ticket.called`: el nombre del servicio, sin
   abreviatura y sin cambiarlo por programa o especialidad. Con él se arma la franja.

   ```json
   { "officeName": "CONS 01", "officeNumber": 1, "serviceName": "Consulta externa" }
   ```

   Hoy llega `"serviceName": "C. EXT."`. El Frontend descarta la abreviatura y, si el nombre
   del consultorio no dice el servicio, solo puede poner «CONSULTORIO 1».

2. **Columnas de fábrica** de un negocio nuevo: `patient` y `office`, sin `service`.

3. **`PUT /api/settings/board` sin `service`** se debe seguir aceptando, y no volver a agregarla.

4. **`presentation` de los televisores** (`show`, `showByOffice`): ignorarla al armar la
   cartelera. Hay televisores que la tienen guardada y ya no hay pantalla para quitarla.

## Qué no tocar

- Las columnas `program` y `specialty`, y sus abreviaturas (`abbreviations`).
- La voz: sigue diciendo el servicio, que es lo que distingue dos consultorios con el mismo
  número.

## Pruebas

- Con la abreviatura «Consulta externa» = «C. EXT.», la casilla trae «Consulta externa».
- Un televisor con `presentation: { "show": "program" }` recibe el nombre del servicio.
- `PUT` con `patient` y `office`, y luego `GET`: vuelven solo esas dos.

## Qué devolver

Qué cambió, si alguna ruta quedó distinta a lo de arriba y el resultado de las pruebas.
