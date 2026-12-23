# SPEC-53 — Del portero al consultorio

Estado: hecha y probada en local (22-dic-2026). Pedida por el dueño por escrito ese día. Contrato:
SPEC-47 del Backend.

## Qué cambia

1. **Portero.** Con varias admisiones, escribe nombre y apellido y **toca la admisión**:
   ese toque registra. Cada tarjeta dice el piso y cuánta gente espera; la de menos
   espera lleva «Menos espera», pero ninguna viene marcada. Con una sola no se pregunta.
2. **Usuarios, portero:** «¿A qué admisiones puede mandar?»: todas, o las que se marquen.
3. **Usuarios, admisionista:** «¿En qué ventanilla atiende?»: «Siempre en la misma» (se
   elige ahí mismo) o «La elige al entrar» (en cualquier admisión o en una).
4. **Admisionista que elige al entrar:** se le pregunta en **cada inicio de sesión**, con
   la última marcada; recargar la página no vuelve a preguntar. Si otra persona la tiene
   abierta, lo dice y pide confirmar.
5. En pantalla se dice «admisión», no «módulo de admisiones», en estos pasos.

## Tareas

- [x] T-53.1 Registrar persona
- [x] T-53.2 Usuarios: portero y admisionista
- [x] T-53.3 Elegir ventanilla al entrar
- [x] T-53.4 Pruebas, compilación y navegador

## Resultado

22-dic-2026: 1334 pruebas, lint y compilación bien. En el navegador, contra una copia de
la base: el portero registra tocando la admisión (también en celular), la admisionista
fija entra directo, la que elige recibe el aviso de ventanilla abierta por otra, recargar
no vuelve a preguntar, y el envío llega a la médica y a la cartelera. En Usuarios se creó
una admisionista con ventanilla y se cambiaron las admisiones de un portero.

Corregido de paso: con la sesión rechazada por el Backend y la cookie viva, `/auth/login`
y la pantalla del rol se mandaban una a otra sin parar; el login ahora comprueba la sesión.

Sin probar: un televisor físico.
