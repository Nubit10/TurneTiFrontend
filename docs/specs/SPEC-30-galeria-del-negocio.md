# SPEC-30 — Galería del negocio (fondo del TV con imagen o video)

Estado: en progreso (9-dic-2026). Corresponde a la SPEC-26 del Backend.
Alcance: `lib/contratos/galeria.ts`, `lib/contratos/cartelera.ts`,
`lib/galeria/backend.ts`, `lib/turnos/fondo-pantalla.ts`,
`lib/api/cliente.ts` (`subirConProgreso`), `app/admin/ajustes/`
(`PanelFondoDeLaCartelera`, `useGaleria`, `SeccionSala`),
`app/pantalla/MarcoCartelera.tsx`, `next.config.js`.
Contrato con el Backend: cambia (ver "Contrato").

## Problema

El fondo de la cartelera solo aceptaba una foto de Cloudinary pegando su
dirección. El Backend ya guarda una galería por negocio (imágenes y videos).

## Propuesta

1. Contrato `lib/contratos/galeria.ts` y traducción pura
   `lib/galeria/backend.ts` (lista, elemento, topes, revisión del archivo con
   `limits` y la duración leída en el navegador, "en uso").
2. Ajustes → Sala de espera → Cartelera → "Fondo de la sala" (tarjeta a lo
   ancho): Fondo de fábrica · Liso · De la galería, vista previa (video sin
   sonido y en bucle), pestañas Imágenes y Videos con miniatura (video:
   `posterUrl` y duración), "Subir", "Poner de fondo", "Borrar", marca
   "En uso" / "Elegido, sin guardar". Poner de fondo edita la copia: se guarda
   con la barra "Guardar cambios" (`PUT /settings/board`, sin
   `backgroundKind`). Subir y borrar van solos.
3. Subida con `XMLHttpRequest` y `upload.onprogress` (`subirConProgreso`):
   barra de avance, "Procesando en el servidor" al 100 %, aviso al salir de
   la página a mitad. `configured: false` apaga Subir con "La subida de
   imágenes no está configurada en el servidor.". Errores: el `message` del
   Backend tal cual.
4. Borrar el que está de fondo: confirma con "Es el fondo de la sala; volverá
   el de fábrica." y relee la cartelera.
5. Televisor y `/pantalla`: el fondo va en el panel "Contenido institucional"
   (diseño de SPEC-24). Un video de la galería (`/video/upload/…mp4|webm|mov`)
   se reproduce `autoplay muted loop playsinline`, `object-fit: cover`; si no
   carga o falla, su primer cuadro (`so_0`, `.jpg`); sin él, el panel liso.
   El tipo se deduce de la URL (coincide con `backgroundKind`); donde solo
   cabe una imagen, `rutaDelFondo` da el primer cuadro. `settings.changed`
   ya relee la foto: el fondo cambia sin recargar.
6. `next.config.js`: `media-src` acepta `https://res.cloudinary.com`;
   `proxyClientMaxBodySize` 52 MB (video de 50 MB); `proxyTimeout` 180 s
   (el Backend tarda en subir el video a Cloudinary).

Qué NO cambia: el encuadre de la foto (un video no se encuadra), el diseño
de la cartelera.

## Contrato

```
GET    /api/media[?kind=image|video]  -> MediaList { configured, limits, items: Media[] }
POST   /api/media  FormData { file }  -> Media (201)
DELETE /api/media/:id                 -> 204
Media { id, kind: image|video, url, posterUrl, format, width, height, bytes,
        duration, name, createdAt, inUse }
GET/PUT /api/settings/board y la foto: + backgroundKind ('image'|'video'|null),
        solo de lectura (mandarlo en el PUT da 400).
Errores: 400, 409 (galería llena), 413, 403, 503.
```

## Tareas

- [x] T-30.1 Contrato, traducción pura y pruebas (10).
- [x] T-30.2 Galería en Ajustes con subida y avance.
- [x] T-30.3 Video de fondo en `/tv` y `/pantalla`.
- [ ] T-30.4 Prueba por el túnel (pasos 1-5 de la guía del Backend).

## Criterios de aceptación

1. Subir una imagen y un video corto: salen en su pestaña con miniatura.
2. Video de fondo: el televisor lo reproduce en bucle, sin sonido, sin recargar.
3. Imagen, luego Liso, luego Fondo de fábrica: el TV cambia cada vez.
4. Borrar el video en uso: el TV vuelve solo al de fábrica.
5. GIF, video de más de 3 min y archivo de más de 50 MB: mensajes claros.
6. `npm run verify` en verde.

## Riesgos

- Por el túnel de ngrok un video de 50 MB tarda; si pasa de 3 minutos sin
  respuesta, el proxy corta.
