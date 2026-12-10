# SPEC-31 — Historial de turnos y Reportes contra el Backend

Estado: en progreso (conectada; falta la prueba por el túnel con `admin`).
Origen: SPEC-27 del Backend.

## Qué

- **Historial** (`/admin/historial`) lee `GET /api/history?from&to&professionalId&serviceId&status`.
  Estados `NOT_ARRIVED | UNCLOSED | ATTENDED | ABSENT`; jornada `MORNING | AFTERNOON | FULL_DAY`.
  Sin canal en vivo: relee al cambiar un filtro (con retraso) y con "Actualizar".
  Etiquetas: "Atendida", "No se presentó", "Sin cerrar", "No llegó",
  "Atendida · sin confirmar", "Atendida · sin confirmar (fin de jornada)". "Movida de <médico>".
  Pestaña "Médicos por día" con `doctorsByDay`; "% atendidos" "—" sin citados.
- **Reportes** (`/admin/reportes`) lee `GET /api/reports/tickets?from&to&serviceId&officeId&professionalId&status&code`.
  `summary` y `byProfessional` se usan tal cual (cuentan todo el periodo aunque `rows` venga recortado).
  Tarjetas Total, Atendidos, Ausentes, Espera promedio ("—" si `null`). Filtros nuevos: Consultorio y Código.
  PDF en el navegador (jsPDF) con lo mismo de la respuesta: nombre, periodo, logo del negocio
  (`GET /api/brand`; sin logo o si falla, sin logo), tarjetas, "Por profesional" y detalle con el turno al final.
- `truncated` → "Hay más resultados de los que caben; acota el periodo o filtra."
- Menú "Informes y registros": llaves `history` → `/admin/historial`, `reports` → `/admin/reportes`.
- Errores 400/403/429: el `message` del Backend tal cual (`mensajeDeError`).

## Dónde

Contrato `lib/contratos/informes.ts`; traducción pura `lib/informes/backend.ts`
(pruebas `tests/informes-del-backend.test.mjs`); `lib/reportes/filas.ts` (fila sin `Turno`),
`lib/reportes/pdf.ts`, `app/admin/reportes/*`, `app/admin/historial/*`.

## Tareas

- [x] T-31.1 Contrato, traducción y pruebas.
- [x] T-31.2 Reportes y PDF contra `/reports/tickets`.
- [x] T-31.3 Historial contra `/history`, sin canal en vivo, etiquetas nuevas.
- [ ] T-31.4 Prueba por el túnel con `admin`: periodo de ayer en Historial, filtro por estado,
  Reportes de hoy con código `c-005`, PDF con logo, periodo de más de 92 días (400 con el mensaje).

## Decisiones abiertas

- D-1: el periodo por defecto del Historial sigue siendo el de la pantalla (hoy); el Backend usa ayer sin fechas.
