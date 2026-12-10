# SPEC-13 — Módulos a la medida en Servicios y Planes

Estado: en progreso (7-dic-2026). Alcance: `/servicios`
(`components/inicio/SeccionServicios.tsx`), `/planes`
(`components/inicio/SeccionPlanes.tsx`) y la pieza nueva
`components/inicio/ALaMedida.tsx`. Contrato con el Backend: sin cambios.

## Problema

El dueño quiere que quede claro que Turnetix se arma según lo que necesite
cada institución (7-dic-2026): "quieren agregar un televisor para la parte de
exámenes, también se puede; entrega de resultados, también". Hoy:

1. **Servicios** lista los módulos dos veces (pestañas arriba y "Todos los
   módulos" abajo, con los mismos 7) y no dice que se adapta por áreas.
   Termina sin llamada a la acción.
2. **Planes** muestra dos planes cerrados. Las ventajas (Acompañamiento,
   Implementación, Escalable) son genéricas. No dice que se pueden sumar
   televisores, áreas, integraciones o módulos nuevos.
3. El botón verde de WhatsApp de Planes tiene otro estilo que el resto.

## Propuesta

Sin alargar las páginas: el bloque nuevo reemplaza al repetido o al genérico.

1. **Servicios**: "Todos los módulos" se reemplaza por **"Se adapta a cada
   área de tu institución"**: tarjetas de áreas de ejemplo (Consulta externa,
   Toma de exámenes y laboratorio, Entrega de resultados, Facturación y caja,
   Vacunación, Odontología), cada una con su fila, su televisor y su voz.
   Una tarjeta punteada "¿Otra área? La configuramos". Enlace "Pruébalo en la
   demo" (la demo ya tiene áreas, SPEC-12). Al final, `BandaDeContacto`.
2. **Planes**: las tres ventajas se reemplazan por **"Arma tu plan a la
   medida"**, justo debajo de las dos tarjetas de plan (antes de la tabla): los planes son la base y se suman complementos:
   - Televisor para otra área (exámenes, resultados…).
   - Más consultorios, salas y ventanillas.
   - Integración con tu sistema de salud (Salud Plus u otro).
   - Módulos a la medida para lo que tu institución necesite.
   - Implementación, capacitación y soporte (en todos los planes).
   Botón "Arma tu plan" (WhatsApp con mensaje escrito).
3. "¿No sabes cuál plan elegir?" se reemplaza por `BandaDeContacto`.

Es real: el sistema ya tiene servicios, consultorios y ventanillas, grupos
de televisores y voz por consultorio; las integraciones y los módulos nuevos
se desarrollan por proyecto (dicho así, sin prometer fechas ni precios).

## Tareas

- [x] T-13.1 Spec.
- [x] T-13.2 `ALaMedida.tsx` y su uso en Servicios y Planes.

## Criterios de aceptación

1. Servicios y Planes dicen claramente que se pueden sumar áreas,
   televisores, integraciones y módulos.
2. Servicios ya no repite la lista de módulos.
3. Sin desbordes en 375 px y escritorio.
4. `npm run verify` en verde.
