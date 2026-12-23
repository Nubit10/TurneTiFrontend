# SPEC-51 — El nombre real del negocio en el televisor y Turnos en curso sin Reportes

Estado: hecha y probada en local (22-dic-2026). Aprobada por el dueño por escrito
ese día. Contrato: SPEC-45 del Backend (`docs/prompts/SPEC-45-frontend.md` allá).
Cierra la decisión D-2 de SPEC-49.

## Problema

1. El televisor de cualquier negocio decía «ESE Hospital San Rafael de Chinu»: el
   nombre estaba escrito en el código.
2. «Turnos en curso» leía `GET /api/reports/tickets` y no abría sin el permiso de
   Reportes.

## Qué cambia

- El nombre sale de `name` en `GET /api/screens/brand` (televisor) y
  `GET /api/brand` (personal), en la misma lectura que el logo:
  `useNombreDelNegocio` en `components/brand/useLogoDelNegocio.ts`.
- `brand.changed` trae `name`: el televisor abierto lo cambia solo.
- Sin red al arrancar no se sabe el nombre: sale «Sistema de Turnos» y se corrige
  cuando el canal abre. Si una relectura falla, se conserva el que ya estaba.
- El nombre fijo salió también del aviso de error del televisor, el título de la
  pestaña, el nombre de la app instalada y el mensaje de la vista previa. Se quitó
  `Logotipo`, que nadie usaba. La página «Nosotros» sí nombra al hospital: es su
  historia.
- «Turnos en curso» lee `GET /api/tickets/today` y ya no muestra «Falta el permiso
  de Reportes».

## Tareas

- [x] T-51.1 Nombre del negocio en el televisor y en vivo
- [x] T-51.2 Quitar el nombre fijo de lo demás, con una prueba que lo cuida
- [x] T-51.3 «Turnos en curso» con los turnos de hoy
- [x] T-51.4 Probar en vivo

## Resultado (22-dic-2026)

- Lint, build y 1333 pruebas en verde.
- 32 de 32 comprobaciones por el Frontend compilado, contra el Backend nuevo y una
  copia de la base (ya borrada).
- En el navegador: un televisor vinculado mostró «Clínica Norte» y cambió a
  «Clínica Norte de Bogotá» sin recargar; una admisionista con solo «Turnos en
  curso» vio la fila del día.
- Necesita el Backend con su SPEC-45. Con uno anterior, el televisor dice «Sistema
  de Turnos» y «Turnos en curso» no carga los turnos (la ruta no existe).
- Sin probar: un televisor físico.
