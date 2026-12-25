# SPEC-67 — Panel del dueño de Turnetix: clientes, planes, pagos y usuarios

- **Estado:** hecha y probada en local
- **Pedido del dueño:** 24-dic-2026
- **Backend:** SPEC-56 (hecha y probada en local; sin commit)

## Problema

El super administrador solo tenía «Negocios»: una lista para crear y apagar. No sabía qué plan
tiene cada institución, cuándo vence, quién pagó tarde, ni cuántas de las credenciales que creó
se usan.

## Qué se hace

`/plataforma` reemplaza a «Negocios». Seis secciones:

| Sección | Para qué |
| --- | --- |
| Resumen (`/plataforma`) | Clientes al día, por vencer y vencidos; lo que hay que atender hoy; lo recibido; usuarios activos frente a credenciales; tickets |
| Clientes (`/plataforma/clientes`) | Cada institución con sus sedes, su plan y su vencimiento. Se crea en tres pasos: institución, plan y acceso del dueño |
| Pagos (`/plataforma/pagos`) | Anticipados, a tiempo y atrasados, por fechas y por cliente. Un pago no se borra: se anula con su motivo |
| Planes (`/plataforma/planes`) | Los planes y sus precios, los descuentos, «Cotizar» y el PDF para el cliente |
| Usuarios (`/plataforma/usuarios`) | Todas las cuentas de todas las instituciones: crear, cambiar la contraseña, encender y apagar |
| Soporte (`/plataforma/soporte`) | SPEC-66 |

## Decisiones

- **Los precios viven en la base y se cambian en el panel.** No salen en la página pública y una
  institución tampoco los ve; el Backend solo trae los de partida.
- Un cliente es la institución; sus sedes son los negocios de antes. «Cliente», «sede» y «cuenta»
  son las únicas tres palabras del panel.
- Suspender es siempre una orden del dueño. Vencer nunca apaga nada solo: pasado el plazo, la
  institución sigue llamando pacientes, pero no crea usuarios, consultorios ni televisores.
- Al crear una cuenta o cambiar una contraseña se muestran los datos una vez, listos para copiar y
  enviar (`EntregaDeAcceso`): después no se pueden volver a ver.
- La contraseña propuesta se puede dictar por teléfono (`lib/plataforma/contrasena.ts`).
- El PDF se arma en el navegador (`lib/plataforma/pdf-de-planes.ts`) con los precios del momento, el
  logo y la letra de la marca (`public/fuentes/`). jsPDF solo se trae al pedirlo.
- En el celular y la tableta las listas van en renglones, no en tablas apiladas.
- El administrador de una institución ve una franja solo cuando su plan está por vencer o vencido
  (`AvisoDelPlan`), sin precios.

## Tareas

- [x] T-67.1 Contrato `lib/contratos/plataforma.ts`, lógica pura `lib/plataforma/` y pruebas.
- [x] T-67.2 Resumen, Clientes, ficha del cliente, Pagos, Planes y Usuarios.
- [x] T-67.3 «Cotizar» y el PDF de los planes.
- [x] T-67.4 Ingreso de una institución suspendida: lo dice y no culpa a la contraseña.
- [x] T-67.5 Prueba de usabilidad por tareas, en PC (1440), tableta (820) y celular (390).
- [ ] T-67.6 Que el dueño lo revise.

## Lo que corrigió la prueba de usabilidad

- La contraseña se perdía al cerrar la ventana donde se creaba la cuenta.
- Al buscar el departamento, «cor» no encontraba «Córdoba» (lista común a toda la aplicación).
- «Planes» medía cuatro pantallas: ahora va en dos pestañas.
- El aviso de hasta cuándo queda pagado estaba debajo del borde de la ventana.
- «Cliente desde» decía el día siguiente cuando se creaba de noche.
- Las listas de Clientes, Pagos y Usuarios eran larguísimas en el celular.
- Al anular el único pago, la ventana decía una fecha que no era.
