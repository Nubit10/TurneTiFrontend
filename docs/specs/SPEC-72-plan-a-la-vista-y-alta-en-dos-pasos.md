# SPEC-72 — Tickets que dicen de dónde y quién, alta de una institución en dos pasos y «Mi plan»

Estado: hecha y probada en local (25-dic-2026).
Pedido del dueño: 25-dic-2026, con captura de la bandeja de tickets. Alcance: `/plataforma/soporte`,
`/plataforma/clientes`, `/plataforma/usuarios`, `/admin/plan` y el menú lateral del administrador.
Contrato con el Backend: cambia (solo campos nuevos); necesita su SPEC-60.

## Problema

1. En la bandeja, el nombre de la institución salía cortado por la hora y no se veía el rol de quien escribe.
2. Crear una institución con su cuenta y su plan pedía cuatro pasos.
3. La institución no tenía dónde ver qué plan tiene ni qué incluye.

## Propuesta

### Bandeja de tickets

Cada fila va en este orden: institución completa (en dos renglones si hace falta, nunca cortada), sede y
municipio, rol con su dibujo y la persona, último mensaje, y abajo el tema a la izquierda y la hora con los
no leídos a la derecha. La conversación abierta lleva lo mismo en su cabecera. Se busca también por el
nombre de la institución. La sede solo sale si se llama distinto a la institución.

### Alta de una institución

Una ventana de dos pasos, los dos a la vista y tocables:

1. **Institución y cuenta.** A la izquierda, nombre, NIT, tipo y lugar; a la derecha, la cuenta de su dueño
   con el usuario propuesto y la contraseña generada. Lo opcional (contacto y nombre de la sede) va plegado.
   Cabe sin desplazarse en un portátil.
2. **Plan.** Las tarjetas de los planes, los televisores y cada cuánto paga; al lado, el nombre completo de
   la institución, lo que recibe con ese plan y la cuenta. Precio acordado, inicio y contrato, plegados.

Si el Backend rechaza un dato del primer paso (usuario o NIT repetidos), la ventana vuelve a ese paso con el
motivo y sin perder nada. Al terminar se entregan institución, plan, dirección, usuario y contraseña, con
«Copiar los datos». Desde Usuarios → «Nueva cuenta» se ve el plan del cliente elegido, y si la institución no
está en la lista, «Crearla con su plan» abre esta misma ventana.

### Mi plan

El administrador de una institución ve «Plan Integrado» bajo el nombre de su institución apenas entra. Al
tocarlo se abre `/admin/plan`: el plan y para quién es, su vigencia, lo que incluye (y aparte, «Y todo lo del
plan Esencial» cuando el suyo lo contiene), los detalles y lo que usa cada sede. Sin plan asignado se dice, con
«Escribir a soporte».

**Los precios no salen nunca en la institución**: el Backend no los manda en esa ruta.

## Reglas

- `/admin/plan` es solo del rol ADMINISTRADOR. No está en el catálogo de secciones: no se enciende ni se apaga
  por usuario. Admisionista, portero y médico no la ven (el Backend responde 403).
- El dueño de la institución ve todas sus sedes; el administrador de una sede, solo la suya.
- Una institución recién creada no dice «vence hoy»: dice «Falta registrar tu primer pago» y hasta cuándo
  tiene plazo.
- `useMiPlan` lee una vez por hora y lo comparten el menú, el aviso y la página.

## Contrato

- Ticket: `business.institution`.
- `GET /my-plan`: `{ institution, status, daysLeft, startsOn, expiresOn, graceEndsOn, awaitingFirstPayment,
  plan: { name, description, integration, maxScreens, hasAds, features, base: { name, features } | null } | null,
  sites: [{ id, name, city, isCurrent, contractedScreens, linkedScreens, activeUsers }] }`.

## Tareas

- [x] T-72.1 Bandeja y cabecera del ticket con institución completa, rol y hora abajo.
- [x] T-72.2 Alta de institución en dos pasos, y su acceso desde Usuarios.
- [x] T-72.3 «Mi plan» en el menú y en `/admin/plan`.
- [x] T-72.4 Pruebas y recorrido en el navegador, en PC y celular, en una copia de la base.

## Criterios de aceptación

1. Un nombre de más de 75 letras se lee completo en la bandeja, el alta, la entrega, el menú y «Mi plan».
2. Con el primer paso vacío no se llega al segundo; sin plan elegido no se puede crear.
3. Un usuario repetido devuelve al primer paso con el motivo y lo escrito.
4. La institución recién creada entra con los datos entregados y ve su plan sin que nadie haga nada más.
5. Ninguna pantalla de la institución muestra un precio.
6. `npm run verify` en verde.

## Resultado

Recorrido en Chrome a 1366 × 768 y 360 × 740 contra una copia de la base: alta completa y entrada de la
institución nueva, «Mi plan» sin plan, con Esencial, con Integrado, con tres sedes y con el menú recogido, y
tickets de administrador, admisionista y portero. Sin errores en la consola. 1531 pruebas y build.

## Fuera de alcance

Que la institución cambie de plan o pague desde su panel: lo pide por Soporte.
