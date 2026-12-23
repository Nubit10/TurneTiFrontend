# SPEC-54 — Prueba de usabilidad de cada flujo

Estado: hecha y probada en local (22-dic-2026). Pedida por el dueño por escrito ese día:
«pruebas y test de usabilidad en cada flujo, validando que no haya flujos contradictorios
ni duplicados, que todo sea intuitivo». Contrato: SPEC-48 del Backend.

Se recorrió la aplicación como cada persona que la usa: super administrador, administrador
de un negocio vacío y de uno con datos, portero, admisionista, médico y televisor, en
computador y en celular.

## Lo que se encontró y se corrigió

**Flujos que no dejaban terminar**

1. La admisionista enviaba al médico a alguien con cita y se le decía que registrara la
   llegada en una pantalla que no tiene. Ahora pregunta y la registra ahí mismo.
2. «Nueva cita» solo ofrecía a los médicos que ya tenían citas en la jornada abierta.
   Ahora salen todos los que pueden recibir una.
3. Al escribir la hora de la cita a mano, el botón seguía apagado hasta salir del campo.
4. Un negocio nuevo entraba a una pantalla vacía. Ahora ve «Primeros pasos», en orden y
   con lo que falta.

**Lo que se contradecía**

5. «No trabaja hoy» salía a médicos que sí atienden pero no tienen citas: «Sin citas hoy».
6. «Atendidos», en la vista del médico, incluía a quien no se presentó: «Ya llamados».
7. «Ventanilla» nombraba dos cosas. Ahora es solo la de Admisiones; en «Turnos por
   servicio» se dice «punto de atención».
8. La hora se escribía de tres maneras (14:20, 02:20 p. m., 2:20 p. m.): siempre
   «2:20 p. m.». El campo donde se escribe sigue en 24 horas, y lo dice.
9. Turnetix, DigiTurno y el nombre de un hospital aparecían mezclados: solo Turnetix.

**Lo que confundía**

10. Registro de llegada no decía médico, consultorio ni servicio.
11. «Cancelar» y «Cancelar cita» estaban juntos: el primero es «Volver».
12. En celular, la admisionista no veía el nombre completo de a quién iba a llamar.
13. Vincular un televisor no decía a qué dirección entrar: «entra a …/tv».
14. Negocios mostraba más de cien filas seguidas: ahora va por páginas.
15. Los avisos salían Con Mayúscula En Cada Palabra; más de 150 palabras sin tilde o sin ñ;
    la página de error estaba en inglés.

## Lo que se deja como está, y por qué

- **La persona de una ventanilla se cambia en Admisiones y en Usuarios.** Es el mismo dato
  visto desde los dos lados y cambia en los dos a la vez.
- **Reportes, Historial y Estadísticas** responden preguntas distintas.
- **La agenda abre en «Mañana» antes de la 1 p. m.** Hay un botón para pasar a la tarde.
- **La franja del televisor dice el servicio y el número** («MEDICINA GENERAL 101») si el
  consultorio no tiene nombre en la pantalla (SPEC-43 del Backend).

> Decidido (dueño, 22-dic-2026): «Registro de llegada» y «Agenda de citas» se quedan
> separadas. Las dos registran la llegada de una cita, pero sirven a dos cargos distintos:
> quien solo registra llegadas no necesita poder mover ni cancelar citas. No unirlas.

## Tareas

- [x] T-54.1 Recorrido por rol y lista de hallazgos
- [x] T-54.2 Correcciones y pruebas (`tests/usabilidad-de-los-flujos.test.mjs`)
- [x] T-54.3 Segundo recorrido, en computador y en celular

## Resultado

22-dic-2026: 1350 pruebas, lint y compilación bien. El segundo recorrido se hizo en el
navegador contra una copia de la base (ya borrada), con el Backend de la SPEC-48.

Sin probar: un televisor físico y la voz oída en una sala. Tampoco lo han usado todavía
personas de un negocio real: el recorrido lo hizo quien programó los cambios.
