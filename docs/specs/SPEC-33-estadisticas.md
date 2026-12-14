# SPEC-33 — Estadísticas

Estado: en progreso (conectada; falta la prueba por el túnel con `admin`).
Origen: SPEC-29 del Backend.

## Qué

Pantalla de **solo consulta** `/admin/estadisticas` (llave `statistics`), en
"Informes y registros" junto a Reportes e Historial. Responde "¿cómo está
funcionando la atención?": espera, duración de la consulta, inasistencia, qué
servicio o médico se atrasa y a qué horas se llena la sala.

- `GET /api/statistics?from&to&serviceId&professionalId`. Sin fechas = hoy;
  hasta 92 días. Sin datos de pacientes.
- Periodos: Hoy, Ayer, Últimos 7 días, Este mes, Personalizado
  (`SelectorDePeriodo`). Filtros: servicio y profesional
  (`useCatalogosDeTurnos`). Recarga al cambiar un filtro (retraso de 350 ms);
  con "Hoy" relee sola cada 60 s. Sin canal en vivo.
- Tarjetas: Turnos, Atendidos (`attendedPercent`), Ausentes, Inasistencia
  (`noShows`, `noShowPercent`), Espera y Atención (promedio, mediana, p90,
  muestras). Cada tiempo con un "?" que explica qué mide.
- `null` → "—" (nunca "0 min" ni "0 %"). `samples` < 5 → "muestra pequeña".
  `autoClosed` > 0 → aviso suave.
- Gráfica de líneas por día (`byDay` tal cual, turnos y atendidos; espera en
  eje aparte); no sale con un solo día. Barras por hora (`byHour`, se rellenan
  con 0 las horas vacías entre la primera y la última) con la espera encima.
- Tablas "Por servicio" y "Por profesional" en el orden del Backend; "Ventanilla"
  (`byCounterUser`) solo si trae filas.
- Errores 400/403/429: el `message` del Backend tal cual; 429 espera
  `Retry-After` y reintenta una vez.

## Dónde

Contrato `lib/contratos/estadisticas.ts`; traducción pura
`lib/estadisticas/backend.ts` (pruebas `tests/estadisticas-del-backend.test.mjs`);
pantalla `app/admin/estadisticas/*` (gráficas en SVG propio, sin dependencias).

## Tareas

- [x] T-33.1 Contrato, traducción y pruebas.
- [x] T-33.2 Pantalla: filtros, tarjetas, gráficas y tablas.
- [x] T-33.3 Menú, permisos y llave `statistics` (sale en Usuarios).
- [ ] T-33.4 Prueba por el túnel (pasos 1-5 de la guía del Backend): hoy, 1-10
  dic con 10 días y tablas, filtro Consulta externa, 93 días con el mensaje
  del servidor, operador sin la sección.

## Decisiones abiertas

Ninguna.
