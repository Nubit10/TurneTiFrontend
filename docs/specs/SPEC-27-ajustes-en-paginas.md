# SPEC-27 — Ajustes en páginas, sin ventanas

Estado: en progreso (9-dic-2026): T-27.1…T-27.3 hechas; falta T-27.4.
Alcance: `app/admin/ajustes/` (índice, secciones y piezas), `lib/ajustes/secciones.ts`
(nueva, pura), `lib/permissions/rutas.ts` (`destinoEnAjustes`),
`tests/ajustes-secciones.test.mjs`, `tests/menu-ajustes.test.mjs`.
Referencia: Ajustes de CliqCut (`components/settings/SettingsHub.tsx`,
`SettingsClient.tsx`): índice agrupado y cada sección en su propia vista con
`?seccion=`.

## Prueba de usabilidad (recorrido de tareas, 9-dic-2026)

Recorrido de cinco tareas del administrador sobre la pantalla de Ajustes de
entonces (lista de opciones + una ventana por opción):

| Tarea | Qué pasó |
| --- | --- |
| Bajar el volumen del televisor | "Volumen" no estaba en "Sonido del llamado" sino dentro de "Pantallas y salas de espera". Sonido apagado y volumen en dos ventanas distintas. |
| Cambiar el fondo de la sala | "Pantallas y salas de espera" decía "fondo" en su detalle, pero adentro solo había un aviso que mandaba de vuelta a Ajustes, a otra opción. Ida y vuelta. |
| Quitar una columna y abreviar un servicio | Dos ventanas, dos "Guardar", aunque el Backend las guarda juntas (`PUT /settings/board`). |
| Vincular un televisor | Tabla de televisores, grupos y PIN apretados en una ventana con scroll propio; las ventanas de confirmación quedaban encima de otra ventana. |
| Saber cómo está todo | 7 filas en "Cartelera de turnos", 1 en "Interfaz", 1 en "Seguridad": bloques desparejos; el logo (de todo el sistema) dentro de "Cartelera". |

Hallazgos: (1) lo que va junto estaba separado (sonido/volumen/voz;
columnas/abreviaturas/fondo); (2) avisos que mandan a otra opción; (3)
ventanas para trabajo largo (voz, televisores); (4) sin dirección propia: no se
puede volver con "atrás" ni compartir el enlace de una sección.

## Diseño

- **Índice + página por sección (como CliqCut).** `/admin/ajustes` muestra el
  hospital arriba y los grupos. Cada fila abre su sección EN LA MISMA PÁGINA,
  con su dirección (`?seccion=…&parte=…`, `history.pushState`): "atrás" vuelve
  al índice y el enlace se puede compartir. Arriba de la sección, "← Ajustes",
  título y para qué sirve. Ninguna ventana (solo las de confirmar).
- **Grupos del índice:**
  - **Sala de espera** — una sola sección con tres partes (pestañas):
    - *Cartelera:* fondo y logo (las columnas y las abreviaturas se quitaron en
      la SPEC-59, T-59.9). El fondo se guarda con una barra "Guardar cambios"
      que aparece solo con cambios. El logo se guarda al subirlo, como antes.
    - *Sonido y voz:* sonido encendido, volumen de la campana y "Probar
      sonido" (una tarjeta, un Guardar) y la voz del llamado (su tarjeta con
      vista previa, "Probar en los TV" y su Guardar).
    - *Televisores:* los televisores vinculados, grupos y PIN.
    El índice muestra UNA fila que abre la página con las tres pestañas
    (SPEC-59, T-59.9; antes eran tres filas, una por parte).
  - **Agenda** — Horarios de atención; Cierre automático de turnos.
  - **Sistema** — Nombres del sistema; Red del hospital (antes "Interfaz" y
    "Seguridad", de una fila cada uno).
- Las direcciones viejas siguen sirviendo: `?abrir=pantallas&pestana=sala`
  → Sonido y voz; `pestana=televisores` → Televisores. `/admin/pantalla` y
  `/admin/pantallas` llevan a la parte nueva (`destinoEnAjustes`).
- Cuenta de demostración: Nombres y Red siguen sin abrirse (aviso).
- Una sección o parte que no existe vuelve al índice / a la primera parte.

## Tareas

- T-27.1 `lib/ajustes/secciones.ts`: leer y escribir `?seccion`/`parte`
  (y las direcciones viejas), con pruebas. `destinoEnAjustes` con la parte.
- T-27.2 Índice y cabecera de sección; Horarios, Cierre, Nombres y Red como
  páginas.
- T-27.3 Sala de espera: pestañas Cartelera / Sonido y voz / Televisores.
- T-27.4 Que el dueño la revise.

## Criterios de aceptación

- Ninguna opción de Ajustes abre una ventana (salvo confirmar).
- Volumen, sonido y voz en la misma página; columnas, abreviaturas y fondo
  con un solo Guardar.
- "Atrás" del navegador vuelve al índice; recargar deja la misma sección.
- `npm run verify` en verde.
