# SPEC-65 — Usuarios más claro, sin «Mi cuenta», y el dibujo del lugar en el televisor

Estado: hecha y probada en local (24-dic-2026); falta que el dueño la revise. Alcance: Usuarios,
Integraciones, Negocios, el ingreso y la cartelera. Va con la SPEC-54 del Backend, hecha a la vez.

## Problema

Pedido del dueño, con capturas de «Editar usuario»:

- «¿Cómo entra?» ofrecía entrar con la contraseña del sistema del negocio. No se va a usar: a
  Turnetix se entra solo con las cuentas que se crean en Turnetix.
- «Mi cuenta» sobra: el administrador cambia su usuario y su contraseña en Usuarios.
- Los permisos no se entendían, y no quedaba claro qué hacer con una admisionista que solo trabaja
  con consultorios: ¿se le pone ventanilla o no?
- En el televisor puede haber dos «Consultorio 1», uno de consulta externa y otro de odontología.

## Qué se hace

1. **Una sola forma de entrar.** Salen «¿Cómo entra?» de Usuarios, la pestaña «Inicio de sesión» de
   Integraciones y todo lo que las sostenía. Retira la SPEC-44.
2. **Sin «Mi cuenta».** El administrador abre su propia cuenta en Usuarios («Tu cuenta»). Para
   cambiar su contraseña escribe también la actual, y vuelve a entrar con la nueva. El super
   administrador, que no tiene Usuarios, la cambia en Negocios → «Cambiar mi contraseña».
3. **La ficha va en tres pasos:** «Rol y cuenta», «Dónde atiende» y «Permisos». El portero tiene
   dos («Rol y cuenta» y «Salas») y el administrador uno.
4. **«Dónde atiende» empieza con una pregunta:** «¿Atiende en una ventanilla?».
   - *Sí, en una ventanilla:* llama a quien llega sin cita, lo atiende y lo envía. Se elige la
     ventanilla (o «La elige al entrar») y los consultorios a los que envía.
   - *No, solo consultorios:* registra la llegada de quien ya tiene cita, y el paciente pasa solo a
     la fila de su médico. No se le asigna ventanilla ni consultorios; si tenía ventanilla, queda
     libre y la ficha lo avisa. Se le enciende «Registro de llegada».
5. **Los permisos son una lista numerada:** número, nombre, qué deja hacer y un interruptor. Primero
   los del trabajo diario y después «Permisos adicionales de administración». Lo que depende de otro
   permiso («Cambiar paciente de profesional», «Gestionar PIN de médicos») sale debajo de él, solo
   cuando está encendido. No se quitó ningún permiso.
6. **En la tabla**, «Dónde atiende» dice «Solo consultorios» y «Permisos» dice cuántos y cuáles.
7. **Un dibujo junto al lugar en el televisor:** diente en odontología y fonendoscopio en las demás
   consultas; una ventanilla no lleva. Sale en la cartelera, la liviana, la vista previa de Ajustes
   y la Simulación. Lo decide el Backend (`icon`), que mira el servicio, el consultorio y el programa
   y la especialidad del médico.

## Decisiones

- «Atención» no está en la lista de permisos: es la respuesta a «¿Atiende en una ventanilla?». Se
  guarda igual que siempre, en `sections`.
- El dibujo se reserva en el cálculo de la letra (`DIBUJO_EM`): no corta el nombre del lugar.

## Tareas

- [x] T-65.1 Retirar el ingreso con el sistema del negocio.
- [x] T-65.2 Retirar «Mi cuenta»; «Tu cuenta» en Usuarios y «Cambiar mi contraseña» en Negocios.
- [x] T-65.3 Ficha en pasos, ventanilla o solo consultorios, y permisos numerados
  (`lib/usuarios/permisos.ts`, `PermisosDeLaCuenta.tsx`, `DondeTrabaja.tsx`).
- [x] T-65.4 Dibujo del lugar (`lib/turnos/icono-del-lugar.ts`, `DibujoDelLugar.tsx`).
- [x] T-65.5 Pruebas y navegador, contra el Backend local: cambiar a «Solo consultorios» y entrar con
  esa cuenta (sin «Atención»), contraseña propia con la actual mal y bien, lo mismo como super
  administrador, y dos «Consultorio 1» en la liviana.
- [ ] T-65.6 Que el dueño la revise y vea los dibujos en un televisor.
