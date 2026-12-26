# SPEC-79 — Alta por pasos con sus sedes, y «Tus sedes» para quien administra varias

Estado: en progreso (26-dic-2026, v4). La v3 y la v4 corrigen lo que el dueño encontró al revisar: ver «Qué estaba mal».
Pedido del dueño: 26-dic-2026, con tres capturas (el paso «Plan» de «Nuevo cliente» y el panel «Super Admin» de su otro
sistema).
Contrato con el Backend: su SPEC-65. Las dos se publican juntas: con una sola, crear un cliente falla.

## Problema

1. «Nuevo cliente» solo crea una sede, y la tarjeta con lo que trae el plan y lo que vale solo se ve en el último paso.
2. No se puede decir quién administra cada sede.
3. Con el plan Esencial, poner 3 televisores suma dos adicionales, aunque el plan dice que trae 3.
4. Se muestra un precio de puesta en marcha que no se va a cobrar.
5. Quien lleva varias sedes cae directo en una, y cambiar de sede depende de encontrar «Mis sedes».

## Qué estaba mal

**En la v3:** el dueño administraba la sede principal, alcanzaba todas y se ofrecía para las demás. El dueño nunca pidió
eso. **El dueño no administra nada:** es un usuario que quizás más adelante vea métricas. La sede principal tiene su
propio administrador, y para cada sede adicional se decide si la lleva ese mismo administrador u otra persona.

**En la v2:**

1. **Desapareció el paso del dueño.** Su cuenta pasó del primer paso a «Sedes», mezclada con las de los demás. El dueño
   solo había pedido agregar sedes; ese paso estaba bien.
2. **La sede principal era una más de la lista.** No se entendía que existe siempre y que es la que usa el plan.
3. **La sede adicional estaba mal cobrada**: $200.000 con los mismos televisores del plan. Es un paquete propio, de
   $250.000 con 2 televisores.
4. **El contador empezaba en 0** («Adicionales: 0»), y parecía que la sede no tenía televisores hasta pagarlos.

## Parte A. «Nuevo cliente» en tres pasos

| Paso | Qué se decide |
| --- | --- |
| 1. Institución y dueño | Nombre, NIT y tipo; la cuenta del dueño, que no administra sedes. Plegado: persona de contacto |
| 2. Plan y sedes | El plan; la sede principal, que ya está puesta, con su administrador; y, si quiere, otras sedes |
| 3. Pago | Cada cuánto paga, publicidad y periodo gratuito. Plegado: precio acordado, inicio y contrato |

**La tarjeta de la derecha está en los tres pasos**: nombre de la institución, lo que trae el plan, y la cuenta línea por
línea, que cambia al instante. El primer plan que se ofrece viene marcado, así la tarjeta nunca está vacía.

```
IPS Salud del Sinú
Plan Esencial
 ✓ 3 televisores incluidos en la sede principal
 ✓ Llamado por nombre y voz  …
───────────────────────────────────────────
 Plan Esencial, con 3 televisores  $400.000
 Sede Norte, con 2 televisores     $250.000
 1 televisor adicional              $50.000
───────────────────────────────────────────
 Al mes                            $700.000
 Gratis hasta el 31 de enero
```

En el celular es una barra fija abajo con el total; al tocarla se abre completa.

### Paso 2, Plan y sedes

```
[ Esencial ✓ ]  [ Integrado ]
┌ Sede principal ──────────────────── Incluida en el plan ┐
│ Nombre · Municipio · Departamento                       │
│ 3 televisores incluidos en el plan             − 3 +    │
│ Su administrador: nombre · usuario · contraseña         │
└─────────────────────────────────────────────────────────┘
┌ Sede Norte ─────────────────────────────────── Quitar ┐
│ Sede adicional: $250.000 al mes                         │
│ 2 televisores incluidos en el valor de la sede  − 2 +   │
│ ¿Quién la administra?                                   │
│  (•) Ana Pérez, la misma de la sede principal           │
│  ( ) Otra persona                                       │
└─────────────────────────────────────────────────────────┘
[ + Agregar otra sede (opcional): $250.000 al mes, con 2 televisores incluidos ]
```

1. **La sede principal existe siempre** y no se quita. Toma el nombre de la institución mientras no se le escriba otro.
2. **La sede principal tiene su administrador**, con su nombre, usuario y contraseña. Es una cuenta distinta de la del
   dueño: el dueño no administra ninguna sede ni se ofrece para administrarla.
3. **Las demás son opcionales**, hasta 20 en total. El botón dice cuánto vale y cuántos televisores trae antes de tocarlo.
4. **Cada sede adicional pregunta quién la administra**: el mismo administrador de la sede principal (de fábrica) u
   «Otra persona», con su usuario y contraseña. Si ya se escribió a otra persona en una sede anterior, también se
   ofrece: nadie se escribe dos veces.
5. **El contador muestra los televisores que tiene la sede**: empieza en los incluidos (3 en la principal del Esencial, 2
   en cada adicional) y no baja de ahí. Solo desde el siguiente suma, y dice cuánto.
6. Volver atrás no borra nada. Cambiar de plan conserva las sedes y recalcula.
7. Un error del Backend trae el campo: se abre su paso y se enfoca ahí, con el mensaje junto al campo.
8. Al terminar, «Cliente creado» da los datos para entrar del dueño y de **cada** administrador, para copiar uno por uno
   o todos. Avisa que las contraseñas no se vuelven a ver.

Todo se puede cambiar después: las sedes en la ficha, y las sedes de cada persona en su cuenta.

## Parte B. La ficha, las cuentas y los planes

1. **Ficha del cliente:** «Cuentas» separa al **dueño** («No administra sedes») de los administradores. Un cliente de antes,
   sin dueño, ofrece «Crear su cuenta». Cada sede dice quién la administra y sus televisores: «3 incluidos + 1 adicional», y cuántos
   hay conectados.
2. **Nueva sede:** los mismos campos del paso 2. Si alguien lleva todas, lo dice y no pide nada más; si no, se elige
   entre los administradores que ya hay o una persona nueva.
3. **Cuenta de un administrador** («Editar la cuenta» y «Nueva cuenta»): «Sedes que administra», con «Todas, también las
   que se abran después» o las que se marquen. Es el único sitio donde se cambia; reemplaza a «Es el dueño de la
   institución».
4. **Cambiar el plan:** muestra cuántos televisores pasa a incluir y los adicionales de cada sede, para quitarlos si el
   plan nuevo ya los trae.
5. **Planes, Cotizador y PDF:** los televisores del plan, el valor de la sede adicional con los suyos, y «Televisor
   adicional». Todo se cambia en Planes. Sin puesta en marcha.
6. **Registrar pago:** «Plan» y «Otro».
7. **Mi plan** (la institución): «3 en la sede principal y 2 en cada sede adicional», nunca precios.
8. **Usuarios** del panel: el rol «Dueño» se crea, se filtra y se edita (nombre, usuario, contraseña, encendido), sin sedes
   que elegir. En la institución no aparece.
9. **El dueño entra** y ve «Mi plan»: su plan, hasta cuándo va y todas sus sedes, sin precios. Sin menú de administración.
   Ahí irán sus métricas, en otra spec.
10. **Usuarios** de una sede: el administrador que la lleva desde otra sale con «Lleva varias sedes» y sin botones.

## Parte C. «Tus sedes» para quien administra varias

Dos menús, según dónde esté, como en el panel que mostró el dueño:

```
 INICIO (/admin/sedes)            DENTRO DE UNA SEDE (/admin/…)
┌──────────────────────┐         ┌──────────────────────┐
│ Turnetix             │         │ Turnetix             │
│ IPS Salud del Sinú   │         │ ‹ Todas las sedes    │
│                      │         │ ┌──────────────────┐ │
│ ▣ Inicio             │         │ │ ▣ Sede Norte     │ │
│ ✓ Plan Esencial      │         │ │   Cereté         │ │
│                      │         │ └──────────────────┘ │
│ TUS SEDES            │         │ │ Turnos en curso    │
│ ● Sede Principal   › │         │ │ Citas              │
│ ● Sede Norte       › │         │ │ Admisión           │
│ ○ Sede Sur   Apagada │         │ │ Servicios …        │
│                      │         │ │ Usuarios · Ajustes │
│ Ana Pérez            │         │ Ana Pérez            │
│ Cerrar sesión        │         │ Soporte · Salir      │
└──────────────────────┘         └──────────────────────┘
```

1. **Al entrar cae en «Inicio»**, no en una sede. Muestra las cifras de hoy sumadas (esperando, atendidos, espera más
   larga, televisores conectados) y una fila por sede con las suyas. Es la pantalla «Mis sedes» de hoy, reorganizada.
2. **Tocar una sede**, en el menú o en su fila, la abre completa en Turnos en curso, sin volver a entrar. Mientras abre,
   esa fila lo muestra y las demás no responden: no se puede entrar a dos.
3. **Dentro de una sede** el menú es el de siempre, bajo el nombre de la sede. «‹ Todas las sedes» va arriba, siempre en
   el mismo sitio.
4. **Siempre se sabe en cuál está:** el nombre va en el menú, en las migas de arriba («IPS Salud del Sinú › Sede Norte ›
   Citas») y, en el celular, bajo el título, con el menú cerrado.
5. **Con una sola sede no cambia nada:** entra directo y no ve «Inicio» ni «Todas las sedes». Si le asignan otra,
   aparecen al volver a entrar o al cambiar de pantalla.
6. Una sede apagada se ve en gris con la palabra «Apagada» y no se abre. El color nunca es la única señal.
7. Con más de 8 sedes, el menú trae un buscador. Los nombres largos bajan a otra línea; no se cortan.
8. «Mi plan» es de la institución: quien lleva varias lo ve en «Inicio», y dentro de una sede ya no se repite.
9. Con el menú plegado, «Todas las sedes» queda como flecha con su nombre al pasar el cursor.

### Casos que no pueden fallar

1. **Dos pestañas.** La sesión es una por navegador. Al entrar a otra sede, las pestañas que estaban dentro de una se
   recargan en la nueva y lo dicen: «Ahora estás en Sede Sur». Las que están en «Inicio» no se mueven.
2. **Sesión vencida.** Quien lleva varias vuelve siempre a «Inicio», no a la pantalla en la que estaba: la entrada abre
   su sede de siempre y podría cambiar citas de una creyendo estar en otra.
3. **El código QR de un televisor.** Al abrirlo desde el celular se elige primero la sede; no se vincula a ciegas en la
   última.
4. **Le quitan una sede mientras está adentro.** Vuelve a la entrada y, al ingresar, esa sede ya no aparece.
5. **No se pudo entrar** (sin red, o la apagaron en ese momento). Sigue en «Inicio», con el motivo.

## Fuera de alcance

- Las métricas del dueño.
- Turnos, citas o reportes de varias sedes juntos.
- Que el administrador de la institución reparta sedes; lo hace Turnetix.
- Admisionistas y porteros: una sola sede, sin cambios.

## Prueba de usabilidad

Con las tres personas (super administrador, administrador de dos sedes, administrador de una), en PC (1366) y celular
(390). Se anota cuántos toques toma, dónde se duda y qué se corrigió.

| Tarea | Se espera |
| --- | --- |
| Crear un cliente con 3 sedes y un administrador | 3 pasos, sin volver atrás |
| Crear otro: una persona con dos sedes y otra con la tercera | Sin escribir a nadie dos veces |
| Decir cuánto paga y por qué, desde cualquier paso | Sin salir del paso |
| Agregar un televisor adicional a una sede | 1 toque, con el precio a la vista |
| Entrar como administrador de dos sedes y abrir la segunda | 1 toque desde «Inicio» |
| Pasar de una sede a otra | 2 toques |
| Decir en qué sede está, desde cualquier pantalla | Sin tocar nada |
| Quitarle una sede a una persona | Desde su cuenta, sin buscar en otro sitio |

Además: todo con teclado, foco visible, lector de pantalla en el menú de sedes, zoom al 200 % y nombres de 120 letras.

### Resultado (26-dic-2026)

En una copia de la base, en PC (1366) y celular (390).

| Tarea | Resultado |
| --- | --- |
| Crear un cliente con 3 sedes | 3 pasos, sin volver atrás |
| Una persona con dos sedes y otra con la tercera | Sin escribir a nadie dos veces; cada una con su usuario y contraseña, para copiar una o todas |
| Decir cuánto paga y por qué | La cuenta está en los tres pasos |
| Agregar un televisor adicional | 1 toque, con el precio al lado |
| Abrir la segunda sede | 1 toque desde «Inicio» |
| Pasar de una sede a otra | 2 toques |
| Decir en qué sede está | Sin tocar nada |
| Quitarle una sede a una persona | Desde su cuenta; si la sede quedaría sin administrador, no deja y dice por qué |

Los cinco casos que no pueden fallar, comprobados. Con 11 sedes, el buscador encuentra sin tildes.

Lo que se corrigió:

1. En el celular y la tableta, «Inicio» mostraba las cifras antes que las sedes: ahora van primero las sedes.
2. El aviso «Ahora estás en …» de la otra pestaña no salía.
3. En el celular, el tercer paso de una ventana quedaba cortado, y al fallar un campo aparecía un hueco blanco abajo.
4. Al cambiar de paso, la ventana no volvía al principio.
5. Una sede nueva toma el departamento de la anterior.
6. «Mi plan» decía «Estás aquí» en una sede aunque se estuviera en «Inicio».
7. «Escribir a soporte» desde «Inicio» abría el menú de una sede.
8. Una sede sin cuentas ya no dice «0 usuarios».

Teclado y foco se revisaron en el menú de sedes, y el zoom al 200 % en «Inicio». No se probó con un lector de pantalla
real: solo se revisaron los nombres que leería.

## Dónde va

`app/plataforma/clientes/ClienteNuevo.tsx` (se parte en un archivo por paso), `components/plataforma/` (`CamposDeLaSede`,
`EleccionDelPlan`, `VentanasDeCuentas`, `EntregaDeAcceso`, `RegistrarPago`), `app/plataforma/clientes/[id]/`,
`app/plataforma/planes/`, `app/admin/plan/`, `app/admin/sedes/`, `components/layout/AppShell.tsx` (el menú de «Inicio» en
su propio archivo), `lib/permissions/rutas.ts`, `lib/auth-routing.ts`, `app/auth/redirect/page.tsx`,
`app/televisores/vincular/`, `lib/contratos/plataforma.ts`, `lib/plataforma/precios.ts`, `lib/plataforma/pdf-de-planes.ts`.

En la sesión, `esDueno` pasa a `llevaVariasSedes` (`managesSites` del Backend): lo que decide qué menú se ve ya no es
ser el dueño, sino tener más de una sede.

## Tareas

- [x] T-79.0 Aprobación del dueño, que pidió además credenciales propias para cada administrador.
- [x] T-79.1 Contrato, precios con televisores incluidos y fuera la puesta en marcha, con sus pruebas.
- [x] T-79.2 «Nuevo cliente» en tres pasos con la tarjeta fija.
- [x] T-79.3 Ficha, cuentas, planes, cotizador, PDF y pagos.
- [x] T-79.4 «Inicio» con «Tus sedes», el menú de una sede y la vuelta.
- [x] T-79.5 Los cinco casos que no pueden fallar.
- [x] T-79.6 Prueba de usabilidad en PC y celular, con lo que se corrija.
- [x] T-79.7 `npm run verify` y prueba completa contra el Backend, en una copia de la base.
- [x] T-79.8 El dueño revisó la v2 y pidió la corrección de la v3.
- [x] T-79.9 v3: el dueño en el primer paso, sede principal fija, sedes opcionales de $250.000 con 2 televisores.
- [x] T-79.10 El dueño revisó la v3 y pidió la corrección de la v4.
- [x] T-79.11 v4: el dueño aparte, sin sedes; administrador propio de la principal; «el mismo u otra persona» en las demás.
- [ ] T-79.12 Que el dueño revise la v4.
