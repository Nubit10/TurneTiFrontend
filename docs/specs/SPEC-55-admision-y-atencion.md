# SPEC-55 — Admisión y Atención en pestañas, y copia vieja en el televisor

Estado: hecha y probada en local (22-dic-2026). Pedida por el dueño por escrito ese día.
No cambia el contrato. Al Backend solo se le piden textos
(`docs/backend/prompt-ventanillas-y-salas.md`). La SPEC-57 reemplaza los puntos 2 y 3: las
pestañas van arriba del contenido y ya no hay menú lateral para la admisionista.

## Qué cambia

1. **Nombres.** «Registrar persona» pasa a **«Admisión»** y la pantalla donde la
   admisionista llama, antes «Admisiones», a **«Atención»**. Las direcciones no cambian
   (`/operador/registrar`, `/operador/llamar`).
2. **Dos pestañas arriba**, Admisión y Atención, para quien tiene las dos («También
   registra personas», en Usuarios). Al entrar abre Atención, que es su ventanilla.
3. **No se repiten en el menú lateral.** Si la persona tiene además otra pantalla, como la
   Agenda, queda una sola entrada, «Atención»: sin ella no podría volver.
4. **Se quitó «Registrar a alguien aquí»** de Atención: para eso está la pestaña Admisión.
5. **«¿A dónde va?» muestra dos filas** y el resto se ve bajando en la lista. Igual en la
   ventana de «Cambiar destino».
6. **Un solo buscador**, por número de consultorio o por médico (también por servicio).
   «1» trae el 1 y los que empiezan por 1; «01», solo el 1. Un número se busca solo en el
   consultorio, para que «1» no traiga a todo el «Piso 1».

7. **La pantalla del administrador «Admisiones» pasa a «Ventanillas».** El dueño: «una
   admisión» es registrar a la persona; ahí se configura desde dónde llama cada
   admisionista. La dirección sigue siendo `/admin/admisiones`.
8. **El lugar se llama «sala»**, como en Televisores, y no «admisión»: «Nueva sala», «¿A qué
   sala va?», «¿En qué sala atiendes hoy?», «¿A qué salas puede mandar?». Reemplaza el
   punto 5 de la SPEC-53. En el televisor, «Solo ventanillas» en vez de «Solo admisiones».

9. **Rol en la ficha de usuario, compacto.** Cada rol es una tarjeta de una línea con su
   ícono y su nombre. El ícono de ayuda junto a «¿Qué hace en el sistema?» abre la función
   de los tres (la descripción que da el Backend).

Se queda «admisiones» donde nombra al área: el servicio «Admisiones» que ve el paciente en el
televisor y «Enviadas por admisiones» en la vista del médico.

## La cartelera rota: «useNombreDelNegocio is not a function»

`public/sw.js` entregaba siempre su copia de `/_next/static`. En producción es correcto,
porque cada archivo lleva su huella en el nombre. Con `next dev` el nombre se repite y el
contenido cambia: una copia vieja se mezclaba con archivos nuevos y recargar no la quitaba.

Ahora la copia manda solo si el servidor marcó el archivo como `immutable`; si no, va
primero la red y la copia queda para cuando no hay conexión. No se cambió el nombre de la
caché: borrarla dejaría a los televisores en uso sin arranque sin internet.

## Lo que se pierde, y por qué

- **Registrar y enviar al médico en un solo paso.** Vivía en «Registrar a alguien aquí».
  Ahora se registra en Admisión, y en Atención se llama y se envía. El Frontend deja de
  usar `POST /api/admissions/direct`; el Backend puede conservarla.

## Tareas

- [x] T-55.1 Nombres, pestañas y menú sin repetir
- [x] T-55.2 Quitar «Registrar a alguien aquí»
- [x] T-55.3 Dos filas con desplazamiento y un solo buscador
- [x] T-55.4 Service worker (`tests/service-worker.test.mjs`)
- [x] T-55.5 «Ventanillas» y «sala» en vez de «Admisiones» y «admisión»
- [x] T-55.6 Tarjetas de rol compactas con ícono de ayuda (la ayuda ya no es una ventanita: SPEC-56)
- [ ] T-55.7 Que el dueño la revise con una admisionista de su base

## Resultado

22-dic-2026: 1356 pruebas, lint, tipos y compilación bien. Pestañas, dos filas y buscador
vistos en `/muestra-admisiones` con 23 destinos de mentira, en computador y en celular.
Ventanillas y Salas y televisores, en la misma muestra, en computador.

El error de la cartelera se reprodujo en Edge con la versión anterior y una copia vieja. Al
llegar la versión corregida falla una vez más, porque esa carga todavía la atiende la
anterior, y desde la siguiente recarga queda bien.

Sin probar: con una sesión real de admisionista y en un televisor físico.
