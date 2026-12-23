# SPEC-56 — Ficha del usuario en dos pasos

Estado: hecha y probada en local (22-dic-2026). Pedida por el dueño ese día, con capturas:
la ayuda de los roles tapaba el formulario y la elección de ventanilla y consultorios era
enredada. No cambia el contrato ni pide nada al Backend.

## Qué cambia

1. **La ayuda de los roles no tapa nada.** El ícono despliega lo que hace cada rol dentro de
   su tarjeta y empuja lo de abajo. Reemplaza la ventanita del punto 9 de la SPEC-55.
2. **Dos pasos en vez de tres:** «Rol y cuenta» y «Ventanilla y consultorios» («Salas» para
   el portero). El administrador tiene uno solo.
3. **La ventanilla, con un toque.** «La elige al entrar» es una opción más junto a las
   ventanillas; cada una dice si está libre o de quién es. Antes se elegía primero la forma
   y después la ventanilla.
4. **Los consultorios, en la misma vista.** Agrupados por servicio, tres por fila y con el
   nombre corto («CONS 01», sin repetir el servicio del título). El título de un servicio
   marca todos los suyos; «Elegir todos», todos. El buscador sale solo con más de 18.
   Se quitaron «Sin sala» y «—», que no ayudan a elegir.
5. **Permisos plegados** en una línea que dice cómo están («Solo llama · por orden de llegada
   · 2 secciones del menú»). Se abren solos si falta marcar algo.
6. **Portero:** «Todas» es una opción más; al quitar la última sala vuelve a «Todas».
7. **Menos clics:** en la lista, tocar «Dónde» abre directo el segundo paso. Una cuenta nueva
   avanza con «Siguiente» (o Enter) y se crea en el segundo; una que se edita se guarda desde
   cualquiera.

## Reglas

- Una cuenta nueva de admisionista nace con «La elige al entrar».
- Quitarle la ventanilla a otra persona se avisa antes de guardar.
- Sin ningún consultorio se puede guardar, con aviso: no podrá enviar a un médico.

## Tareas

- [x] T-56.1 Función de cada rol dentro de su tarjeta
- [x] T-56.2 Ventanilla y consultorios en un solo paso (`app/admin/usuarios/DondeTrabaja.tsx`)
- [x] T-56.3 Nombre corto del consultorio (`lib/usuarios/nombre-corto.ts`, 3 pruebas)
- [x] T-56.4 Permisos plegados con su resumen
- [ ] T-56.5 Que el dueño la revise en su base

## Resultado

Visto en `/muestra-admisiones?vista=usuarios`: crear un portero y una admisionista, editar,
guardar y volver a abrir con lo elegido; 1366 px, y la admisionista también a 390 px. Sin
probar con una sesión real.
