# SPEC-38 — Pantalla solo de publicidad

Estado: en progreso (conectada; falta la prueba por el túnel con `admin`).
Origen: SPEC-35 del Backend («Pantalla solo de publicidad»). Aquí es SPEC-38
porque SPEC-35 ya es el rediseño de Televisores. Se suma a SPEC-34.

## Qué

1. **Contrato** (`lib/contratos/salas.ts`): `layout.queue` se puede esconder;
   `layout.showHeader` (si falta, `true`); `adsOnly` de solo lectura en cada
   televisor de `GET /rooms` y en `screen` de `GET /screens/board`. Sin rutas
   nuevas: `PUT /screens/:id/display` y `PUT /rooms/:id/display` mandan las
   tres secciones con sus `x,y,w,h` y `showHeader`.
   Errores: tres escondidas → 400 `La pantalla tiene que mostrar al menos una
   sección.`; `showHeader` no booleano → 400.
2. **Lógica pura** (`lib/pantallas/diseno-del-televisor.ts`,
   `salas-del-backend.ts`): `DisenoDelTelevisor` gana `encabezado`;
   `esDePublicidad` (Turnos escondido); regla "al menos una sección" en vez de
   "Turnos siempre visible"; `sePuedeEsconder`; plantillas con `grupo`
   (`turnos` / `publicidad`: Solo video, Solo imágenes, Video + imágenes), que
   conservan las coordenadas de lo escondido y no cambian el encabezado.
   `publicidad` en `TelevisorDeLaSala` y `PantallaDelTelevisor` (de `adsOnly`;
   sin él, se deduce de Turnos).
3. **Editor, pestaña Diseño**: interruptor por parte (Turnos, Video, Imágenes)
   y "Mostrar encabezado" arriba del lienzo; apagar la última → "La pantalla
   tiene que mostrar al menos una sección."; mostrar sin hueco → "No hay
   espacio libre: achica otra sección primero."; aviso morado "Pantalla de
   publicidad" con Turnos apagado; lienzo y miniaturas sin franja si no hay
   encabezado; plantillas en "Con turnos" y "Publicidad".
4. **Editor, demás pestañas**: "Qué muestra" y "Columna Servicio" apagadas con
   la nota y "Ir a Diseño" (lo elegido se guarda); "Video sin sonido" dice "En
   una pantalla de publicidad no hay llamados que tapar" (no lo cambia solo);
   etiqueta "Publicidad" en la cabecera del editor; la vista previa en grande
   no ofrece turnos de ejemplo.
5. **Lista**: etiqueta "Publicidad" (megáfono) bajo el nombre y "Sin turnos ·
   Video" en vez de "Muestra: …".
6. **`/tv`** (`Cartelera`, `PantallaEnVivo`): sin encabezado la cuadrícula usa
   todo el alto y los mandos flotan arriba a la derecha; de publicidad no
   pinta Turnos, ignora `turno.llamado` y `voz.prueba` (sin campana, voz ni
   audio del servidor) y calla la voz al pasar a publicidad.
   `screen.changed` ya relee la foto: el cambio llega sin recargar.

## Tareas

- [x] T-38.1 Contrato, traducción y reglas puras (+ pruebas).
- [x] T-38.2 Editor de diseño, pestañas y lista.
- [x] T-38.3 `/tv` sin encabezado y sin llamados en publicidad.
- [ ] T-38.4 Prueba por el túnel (pasos 1-8 de la guía del Backend).
