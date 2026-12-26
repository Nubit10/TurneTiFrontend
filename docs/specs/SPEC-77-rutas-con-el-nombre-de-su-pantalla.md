# SPEC-77 — Cada dirección con el nombre de su pantalla, y Admisión para el administrador

Estado: hecha y probada en local (26-dic-2026); falta que el dueño la revise.
Pedido del dueño: 26-dic-2026, con captura. Vale como aprobación.
Contrato con el Backend: no cambia. El Backend ya dejaba registrar al administrador.

## Problema

- La pantalla «Ventanillas» abría en `/admin/admisiones`. Admisión es otra cosa: registrar a quien llega, que lo
  hacen la admisionista y el portero. Otras cinco direcciones tampoco decían lo que abren.
- El administrador no tenía «Admisión» en su menú.

## Reglas

1. La dirección dice lo mismo que el menú:

   | Pantalla | Antes | Ahora |
   | --- | --- | --- |
   | Ventanillas | `/admin/admisiones` | `/admin/ventanillas` |
   | Consultorios | `/admin/modulos` | `/admin/consultorios` |
   | Admisión | `/operador/registrar` | `/operador/admision` |
   | Atención | `/operador/llamar` | `/operador/atencion` |
   | Registro de llegada | `/operador/admisiones` | `/operador/llegada` |
   | Turnos por servicio | `/operador/ventanilla` | `/operador/turnos-por-servicio` |

2. Las direcciones de antes llevan a la nueva (`redirects` de `next.config.js`, 307). Las specs anteriores conservan
   la dirección que tenían en su momento.
3. Quién entra a Admisión: el portero y el administrador, siempre; la admisionista, si se le da en Usuarios.
   Ventanillas es solo del administrador.
4. En el menú del administrador, el grupo «Atención» (Admisión y Turnos por servicio) va después de «Operación»: al
   final quedaba fuera de la vista.
5. Las tarjetas de ventanilla van en una o dos columnas según el ancho del formulario, no el de la pantalla: con el
   menú lateral quedaban angostas y con los nombres partidos.

## Dónde está

`lib/permissions/rutas.ts` (`tambienDe`, `seccionesDelMenu`), `lib/ajustes-del-negocio/backend.ts`
(`RUTA_DE_LA_LLAVE`), `next.config.js`, `components/admisiones/elegir-ventanilla.module.css`.

## Tareas

- [x] T-77.1 Direcciones nuevas, en carpetas, menú, permisos, enlaces y pruebas; las viejas redirigen.
- [x] T-77.2 «Admisión» para el administrador y su lugar en el menú.
- [x] T-77.3 Tarjetas de ventanilla según el ancho del formulario.
- [x] T-77.4 Trece direcciones con administrador, portero y admisionista, y un registro hecho por el administrador,
  en una copia de la base. Vista a 1366, 768 y 390.
- [ ] T-77.5 Que el dueño la revise.
