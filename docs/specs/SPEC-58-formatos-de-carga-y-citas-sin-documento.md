# SPEC-58 — Formatos de carga y citas sin documento

Estado: hecha y probada con el Backend simulado (22-dic-2026); falta la prueba con el real
(T-58.7). No pide nada nuevo al Backend. Conecta la SPEC-49 del Backend: el Excel de citas puede
venir de cualquier sistema, y las citas pueden llegar sin el documento del paciente.

## Qué cambia

1. **Cargar agenda con un archivo desconocido.** El Backend reconoce Salud Plus y Kubapp. Con
   cualquier otro, el administrador ve una ventana de dos pasos:
   - «Columnas»: cada columna del archivo con sus ejemplos y una lista para decir qué es. Llega
     con la propuesta del Backend puesta y arriba dice qué falta.
   - «Revisar y cargar»: orden de la fecha y del nombre, cómo quedarían las primeras citas y el
     nombre del formato. «Guardar y cargar» lo deja listo para la próxima vez.

   Quien no es administrador solo ve el mensaje del Backend.
2. **Resultado de la carga:** botones para abrir la ficha de cada médico sin consultorio, solo a
   quien ve Profesionales. Abren en otra pestaña, en el paso del consultorio, para no perder
   el resultado.
3. **Registro de llegada:** un solo campo para documento o nombre.
4. **Citas sin documento:** la etiqueta no se pinta en la agenda, el detalle, la llegada ni el
   historial.
5. **Ajustes → Agenda → Formatos de archivo:** los guardados, con sus columnas, y «Eliminar».
6. **Instrucciones de la carga:** lo obligatorio es fecha y hora, paciente y médico; sirve XML o
   Excel.

## Reglas

- Los ejemplos del archivo pueden ser nombres de pacientes: viven en la ventana abierta, no se
  guardan ni se registran.
- Una columna sirve para un solo dato y un dato sale de una sola columna: al elegirlo en otra,
  la anterior queda en «No usar».
- El paciente va en una columna (nombre completo) o en dos (nombres y apellidos), no en ambas
  formas.
- La vista previa se pide al entrar al segundo paso y al cambiar un orden, no en cada clic
  (tope: 60 cada 10 minutos).
- Con números en lo escrito se busca por `document`; sin números, por `name`.

## Tareas

- [x] T-58.1 Contrato y traducción pura (`lib/citas/formato-de-carga.ts`), con pruebas
- [x] T-58.2 Ventana del formato nuevo y resultado con enlaces
- [x] T-58.3 Ficha del médico desde su enlace (`/admin/profesionales?ficha=<id>`)
- [x] T-58.4 Registro de llegada por documento o nombre
- [x] T-58.5 Citas sin documento
- [x] T-58.6 Formatos guardados en Ajustes
- [ ] T-58.7 Prueba final del Backend, con una sesión real

## Resultado

Visto en `/muestra-citas` (solo desarrollo, pacientes inventados), a 1366 × 768:

- Archivo desconocido: columna que falta, fecha al revés, vista previa, nombre reservado,
  guardar y cargar, y médicos sin consultorio con su enlace.
- Archivo desconocido de un día pasado: pregunta, y carga con el formato y la confirmación.
- Quien no es administrador (`?admin=0`): solo el mensaje.
- `?vista=llegada`: buscar «perez ana» y registrar la llegada de una cita sin documento.
- `?vista=formatos`: la sección en Ajustes, y eliminar un formato.

`/muestra-profesionales?ficha=med-1` abre la ficha en «Consultorio y jornada». El historial sin
documento tiene prueba automática, pero no se vio en pantalla.

El Backend no estaba encendido: la prueba final de su prompt (T-58.7) sigue pendiente.
