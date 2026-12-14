# SPEC-41 — Pantalla de vinculación del televisor

Estado: en progreso (hecha; falta que el dueño la vea en el televisor).
Origen: pedido del dueño (13-dic-2026) con una imagen del diseño.

Se suma a SPEC-40. Solo cambia cómo se ve `/tv` sin vincular y el paso a la
cartelera; el flujo de código, QR y preguntas al Backend no cambia.

## Qué

1. **Diseño de la imagen del dueño.** Fondo claro azulado, logo Turnetix con
   «Turnetix TV», título «Vincula este / televisor» (la segunda palabra en
   azul), instrucciones y tres pasos con ícono, número y flechas. A la derecha
   una tarjeta con «Listo para vincular», el QR, «Código temporal» en grande y
   «Expira en m:ss». Pie: «Si el código expira, la pantalla se actualiza
   automáticamente.» Sin red o con 429, la píldora y el pie lo dicen.
2. **Sirve para la APK y el navegador.** La APK abre `/tv`: es la misma
   página. Todo se mide con `--u = min(1vh, 0.5625vw)` (cuadro 16:9), en
   `app/tv/vinculacion.module.css`, sin depender de clases nuevas de Tailwind.
3. **Carga liviana al vincular.** Al llegar `linked`, la cartelera se monta
   debajo y encima se ve «Televisor vinculado · Conectado como {nombre} ·
   {sala}», un anillo que gira alrededor del logo y una barra que se llena
   (solo CSS). A los 2,8 s se desvanece en 0,5 s. Con movimiento reducido,
   sin animaciones.

## Tareas

- [x] T-41.1 Diseño nuevo de la vinculación (`VinculacionConCodigo.tsx`).
- [x] T-41.2 Carga al vincular (`CargandoLaCartelera`, `TvCliente.tsx`).
- [x] T-41.4 Textos en una sola línea (pedido del dueño): título «Vincula
  este televisor» en una línea, instrucción corta, pasos como tarjetas con
  número e ícono arriba, título y detalle de una línea; la tarjeta del código
  toma solo su ancho. Sin desbordes a 1920×1080 ni 1920×913.
- [ ] T-41.3 Que el dueño la vea en el televisor (APK) y en el PC.
