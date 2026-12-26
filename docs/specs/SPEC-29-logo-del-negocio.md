# SPEC-29 — Logo del negocio

Estado: en progreso (9-dic-2026). Corresponde a la SPEC-24 del Backend.
Alcance: `lib/contratos/marca.ts`, `lib/marca/`, `components/brand/`,
`components/layout/AppShell.tsx`, `app/pantalla/MarcoCartelera.tsx`,
`app/tv/`, `app/medico/MedicoClient.tsx`, `app/admin/ajustes/EditorLogo.tsx`,
`lib/tiempo-real/mensajes.ts`, `lib/api/canal-en-vivo.ts`, y la limpieza de
`/api/marca` (`manifest.ts`, `layout.tsx`, `public/sw.js`, `lib/reportes/pdf.ts`,
`lib/backend/marca.ts`, `lib/backend/rutas-pendientes.ts`).
Contrato con el Backend: cambia (ver "Contrato").

## Problema

El logo se pedía a `/api/marca` y `/api/marca/logo`, rutas del monolito que
el Backend nuevo no tiene (404; el proxy respondía el logo de fábrica). Cada
negocio ya tiene su logo en Cloudinary a través del Backend.

## Propuesta

1. Contrato `lib/contratos/marca.ts` (`BrandLogo`, `BrandStatus`) y
   traducción pura `lib/marca/backend.ts` (logo, estado, validación del
   archivo, baja resolución). El logo de fábrica es la marca Turnetix
   (`public/img/turnetix-marca.png`, `LOGO_DE_FABRICA`): los PNG del logo
   del hospital de `public/img/logo/` ya no están en el proyecto.
2. Mostrar el logo (`useLogoDelNegocio`, una sola lectura por página):
   - Personal: `GET /api/brand` (Bearer del personal) → `logo?.url`.
   - Televisor vinculado: `GET /api/screens/brand` (token del televisor, lo
     pone `proxy.ts`).
   - Sin sesión con el código del negocio (vincular TV, entrada del médico):
     `<img src="/api/brand/logo/{codigo}">` por el proxy (mismo origen,
     ADR-0002); el Backend redirige a la imagen. Con 404, `onError` → fábrica.
   - Inicio de sesión del personal: no muestra el logo del negocio.
   Nunca una imagen rota: cualquier fallo de carga → fábrica.
   `object-fit: contain`. La cartelera, sin logo, sigue con la cruz
   (diseño de SPEC-24).
3. Barra lateral: la tarjeta "Institución" lleva el logo en vez de "SR".
4. En vivo: `brand.changed` (`/realtime/stream`, `/doctor/stream`,
   `/screens/stream`) → `marca.cambiada` con el `logo`; se repinta sin
   recargar. Si el canal vuelve sin estar al día, se relee el logo.
5. Ajustes → Logo: logo actual o "Logo original del sistema"; con
   `configured: false`, "Subir" apagado y el aviso del Backend. Subir:
   `PUT /api/brand/logo` (`FormData`, campo `file`), PNG/JPG/WEBP, 5 MB,
   validado antes en el navegador. Responde `BrandStatus`. Aviso de baja
   resolución con `lowResolution`. "Volver al logo original":
   `DELETE /api/brand/logo`. Los errores muestran el `message` del Backend.
6. Se borra todo `/api/marca`: el manifiesto y el ícono del iPhone usan el
   logo de fábrica (sin sesión no se sabe el negocio), el service worker deja
   de guardar `/api/marca/logo`, el PDF pide `GET /api/brand` y baja la
   imagen de Cloudinary, y el proxy ya no responde `/api/marca/logo`.

### Si «Subir logo» está apagado

Es el Backend quien responde `configured: false`: le faltan `CLOUDINARY_CLOUD_NAME`,
`CLOUDINARY_API_KEY` o `CLOUDINARY_API_SECRET` en su `.env`. Las tres están en el panel de Cloudinary;
al ponerlas hay que reiniciarlo. Sin ellas tampoco se suben fotos ni videos en los televisores. Visto el
25-dic-2026 en el equipo del dueño: las tres estaban vacías.

## Contrato

```
GET    /api/brand               Bearer del personal  -> BrandStatus
GET    /api/screens/brand       Bearer del televisor -> BrandStatus
GET    /api/brand/logo/:codigo  público -> 302 a la imagen | 404
PUT    /api/brand/logo          FormData { file } (sección Ajustes) -> BrandStatus
DELETE /api/brand/logo          -> { logo: null }
canal: { type: 'brand.changed', logo: BrandLogo | null }

BrandLogo   { url, width, height, bytes, format: png|jpg|webp, updatedAt, lowResolution }
BrandStatus { configured, logo: BrandLogo | null }
Errores: 400 (archivo), 413 (> 5 MB), 403 (sin Ajustes), 503 (Cloudinary).
```

## Tareas

- [x] T-29.1 Contrato, traducción pura y pruebas.
- [x] T-29.2 Logo en barra lateral, Ajustes, cartelera, `/tv` y `/medico`,
      y `brand.changed` en el canal.
- [x] T-29.3 Ajustes → Logo contra `/api/brand/logo`.
- [x] T-29.4 Quitar `/api/marca` (manifiesto, service worker, PDF, proxy).
- [ ] T-29.5 Prueba por el túnel (pasos 1-5 de la guía del Backend).

## Criterios de aceptación

1. Subir un PNG grande: se ve en la barra lateral y, sin recargar, en el
   televisor y en la cartelera.
2. Uno de menos de 300 px: aviso de baja resolución.
3. Un GIF o uno de más de 5 MB: mensaje (del navegador o del servidor) y el
   logo no cambia.
4. "Volver al logo original": todas las pantallas vuelven al de fábrica.
5. Vincular TV con el código del negocio: su logo; con un código inventado,
   el de fábrica.
6. `npm run verify` en verde.

## Fuera de alcance

El ícono de la app instalada con el logo del negocio (necesitaría saber el
negocio sin sesión).
