# SPEC-50 — Módulo de Admisiones y flujos sin duplicar

> Cambiada por la SPEC-73 (25-dic-2026): los consultorios y las ventanillas se marcan uno por uno en el televisor.

Estado: hecha y probada en local (22-dic-2026); falta que la API del 3010 pase a
la fase 2. El dueño lo pidió por escrito el 22-dic-2026.
Alcance: Ajustes > Sala, Televisores, Usuarios, Consultorios, el menú, la pantalla
de la admisionista y una pantalla nueva, Admisiones.
Contrato con el Backend: su SPEC-44 (`docs/prompts/SPEC-44-frontend.md` allá).

> v2 (25-dic-2026, pedido del dueño): el punto 3 se deshace. Lo que muestra un
> televisor se puede cambiar siempre: consultorios y ventanillas se encienden y se
> apagan en «Qué muestra» cuando se quiera, y «Copiar de otro televisor» copia todo.
> Solo no se guarda con las dos cosas apagadas. Backend: su SPEC-44 v2.

## Problema

1. Las fotos y los videos se subían en dos lugares: el fondo de la cartelera y el
   televisor.
2. «Entregar turno» repetía el registro del portero.
3. Un televisor creado solo para consultorios dejaba agregar admisiones después, y
   al revés.
4. Las ventanillas se creaban dentro de Televisores, y no se podía decir quién
   atiende cada una.

## Propuesta

1. Las fotos y los videos se suben solo en el televisor (Videos e imágenes). El
   fondo de la cartelera ofrece de fábrica o liso.
2. Se quita «Entregar turno».
3. Al vincular se elige «Solo consultorios», «Solo admisiones» o «Las dos cosas».
   Lo que no se eligió sale bloqueado en el editor (ya no, v2).
4. Pantalla `/admin/admisiones` (solo administrador): módulos, ventanillas y quién
   atiende cada una. Un módulo es una sala del Backend con ventanillas.

## Decisiones

- D-1 (resuelta): el módulo no es una entidad nueva. Es la sala, así el portero, la
  fila y el televisor siguen igual.
- D-2 (resuelta): quien tiene ventanilla entra directo a ella y no ve «Cambiar
  ventanilla». Quien no tiene, elige una libre.
- D-3 (resuelta): «Turnos por servicio» (`/operador/ventanilla`) se queda. Sin
  «Entregar turno», su fila solo se llena desde Integraciones.
- Con una API sin SPEC-44, Admisiones avisa que aún no se puede asignar personas,
  y todo lo demás funciona.

## Tareas

- [x] T-50.1 Un solo lugar para subir fotos y videos
- [x] T-50.2 Quitar «Entregar turno» y su llave `walk-in`
- [x] T-50.3 Televisor que no cambia de tipo (vincular, QR y editor)
- [x] T-50.4 Pantalla Admisiones
- [x] T-50.5 Entrada directa de la admisionista
- [x] T-50.6 Usuarios y Consultorios sin duplicar las ventanillas
- [x] T-50.7 Probar en vivo contra la API
- [ ] T-50.8 Repetir por el túnel cuando el 3010 pase a la fase 2
- [x] T-50.9 Lo que muestra un televisor se cambia siempre (v2)

## Resultado (22-dic-2026)

- Lint y typecheck limpios; 1340 pruebas con `npm test -- --test-concurrency=2`.
- En el navegador, con el build de producción y el Backend de la SPEC-44 en una
  copia de la base (ya borrada):
  - Crear un módulo con dos ventanillas, asignar a una persona al crear y a otra
    después, y quitar el módulo (la ventanilla ya usada queda desactivada).
  - La admisionista entra directo a su ventanilla, llama y atiende.
  - Televisor solo de admisiones: consultorios bloqueado. Televisor con las dos
    cosas: al quitarle admisiones avisa y, tras guardar, queda bloqueado.
  - Vincular desde el QR no deja seguir sin elegir qué muestra.
  - Editar a una admisionista en Usuarios conserva su ventanilla.
- Después de esa prueba solo cambiaron textos de Consultorios y del aviso «Quitar
  módulo».
- Sin probar: el túnel, un televisor físico y subir un archivo.
