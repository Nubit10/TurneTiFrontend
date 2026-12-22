# SPEC-46 — Traer la agenda de Salud Plus (adaptadores del conector)

Estado: en progreso (18-dic-2026).
Origen: SPEC-40 del Backend («Adaptadores de agenda»). Aquí es SPEC-46 porque
SPEC-40 ya es «Entrar sin el código del negocio». Se suma a SPEC-42 (el
conector «Traer la agenda»): todo lo de SPEC-42 sigue igual.

## Qué

El conector ahora tiene **adaptadores**. «Otro sistema» es el formulario de
SPEC-42 (credenciales, petición, lectura). «Salud Plus» pide solo ambiente,
Client ID, secreto e institución: DigiTurno ya sabe hablar con su API. Sigue
habiendo un conector por negocio.

1. **«¿Qué sistema usa el negocio?»** arriba de «Traer la agenda», con dos
   tarjetas: Salud Plus y Otro sistema. Al abrir se marca la de
   `connector.adapter`; sin conector, ninguna (y no hay formulario hasta
   elegir). Cambiar de tarjeta cambia el formulario; no se guarda hasta
   «Guardar».
2. **Formulario de Salud Plus:** conexión (la de SPEC-42), ambiente (Pruebas /
   Preproducción / Producción; `local` no se muestra), Client ID (≤ 200),
   secreto (si `secretsSet.clientSecret` y el conector ya es de Salud Plus:
   «•••••• guardado» con «Cambiar»; solo se manda si se cambió), institución
   (entero ≥ 1, opcional) y el calendario de SPEC-42. Ayuda fija: pedir a
   Salud Plus un usuario de integración (client_credentials) con lectura en
   Asignar Citas.
3. **Pasarse de sistema** borra los secretos del anterior: el secreto
   guardado solo cuenta si el conector guardado es del mismo sistema. Sin él,
   el secreto es obligatorio (revisión local y 400 `secrets.clientSecret`).
4. **Probar con Salud Plus:** el mismo cuadro; dice «Muestra de la primera
   página». Los errores `ok: false` van tal cual. `field: "paciente"` se
   muestra como «Paciente» en la lista de errores.
5. **Paciente pendiente:** con `pendingPatient > 0` en un día del resumen:
   «N citas esperan los datos del paciente; se cargan en los próximos ciclos.»
6. **Médicos sin enlazar:** `unlinked` (de Probar y de
   `lastSummary.days[].unlinked`, sin los ya enlazados) da el aviso «N médicos
   de Salud Plus sin enlazar (M citas sin cargar)» con «Enlazar». La ventana
   lista los sin enlazar con un selector de médicos activos de DigiTurno
   (`GET /professionals`) y los ya enlazados (`professionalLinks`) con
   «Quitar enlace». `PUT /api/integration-connector/professional-links
   { externalUserId, professionalId | null }` → `{ connector }`. Errores del
   servidor tal cual. Después de enlazar, sugiere «Sincronizar ahora».

Lógica pura: `lib/integraciones/conector.ts` (contrato
`lib/contratos/conector-de-agenda.ts`).

## Tareas

- [x] T-46.1 Contrato, lógica pura y pruebas.
- [x] T-46.2 Selector de sistema, formulario de Salud Plus, Probar y resumen.
- [x] T-46.3 Médicos sin enlazar: aviso y ventana de enlaces.
- [x] T-46.4 Muestra sin Backend (`/muestra-integraciones?conector=saludplus`).
- [ ] T-46.5 Prueba por el túnel (pasos 1-5 de la guía del Backend: genérico
      abre en «Otro sistema», Salud Plus con datos inventados → «no aceptó el
      clientId o el secreto» sin guardar, guardar sin secreto → error junto
      al campo, credenciales reales de `api-pruebas` con enlazar y
      sincronizar, recargar → «guardado»). **Falta:** la contraseña de
      `admin` y credenciales de Salud Plus.
