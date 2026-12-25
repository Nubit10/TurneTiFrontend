# SPEC-68 — «Mis sedes»: el dueño de una institución entra a cada una

- **Estado:** hecha y probada en local
- **Pedido del dueño:** 24-dic-2026
- **Backend:** SPEC-56 (hecha y probada en local; sin commit)

## Problema

Quien tiene varias sedes debía cerrar sesión y entrar con otra cuenta para ver cada una.

## Qué se hace

- «Mis sedes» (`/admin/sedes`), solo para el dueño de la institución: pacientes esperando, en
  atención y atendidos hoy en cada sede, la espera más larga y los televisores conectados.
- «Entrar» abre esa sede sin volver a escribir la contraseña. La tarjeta de la institución, arriba
  en el menú, dice en cuál está y vuelve a «Mis sedes».
- Dentro de una sede es su administrador, con todas sus pantallas.

## Decisiones

- El Backend entrega un token nuevo para esa sede y la sesión se renueva en el servidor
  (`entrarASede` en `app/actions/auth.ts`): el token no pasa por la página.
- La sesión es una por navegador. Si hay otra pestaña abierta, se recarga en la sede nueva: así no
  se guarda en una sede creyendo estar en otra.
- «Mis sedes» no es un permiso que se reparta (`soloDueno` en `lib/permissions/rutas.ts`): ni una
  lista de secciones que la incluya ni otro rol la abren. El administrador de una sede no la ve.

## Tareas

- [x] T-68.1 `isOwner` y la sede actual en la sesión; permiso `soloDueno` y pruebas.
- [x] T-68.2 Pantalla «Mis sedes» y cambio de sede.
- [x] T-68.3 Aviso a las otras pestañas.
- [x] T-68.4 Prueba en el navegador: entrar a otra sede, volver, dos pestañas, y un administrador
      de sede que no la ve.
- [ ] T-68.5 Que el dueño la revise.
