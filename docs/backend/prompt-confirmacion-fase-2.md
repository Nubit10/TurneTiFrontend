# Para el Backend: el Frontend está listo para la fase 2 (SPEC-42)

> **No enviar todavía.** Envíalo cuando la prueba por el túnel (paso 1) haya
> salido bien. Copia todo lo que sigue.

---

**Probé la fase 1 por el túnel y salió bien. Puedes pasar el túnel a la fase 2.**

El Frontend ya funciona con las dos fases:

1. **Agenda:** usa `POST /appointments/schedule/search` y `POST /appointments/schedule/:professionalId/search`. Solo si la ruta responde 404 «Cannot POST…» usa el `GET` de antes. No quites los `GET` todavía: avisaré cuando esté probado con la fase 2.
2. **Ajustes de la cartelera y de la voz:** el `PUT` ya no manda `code` ni `number`. Ya no se devuelven tal cual.
3. **Servicios y Reportes:** no se manda `prefix` ni el filtro `code`.
4. **Entregar turno:** manda siempre `firstName` y `lastName`.

No pide campos ni rutas nuevas.
