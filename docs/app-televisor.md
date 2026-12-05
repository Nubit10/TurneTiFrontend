# App del televisor (Turnos TV)

La app **Turnos TV** muestra la cartelera de la sala de espera en televisores
con Android TV / Google TV o en un TV Box Android. Se instala con la app
**Downloader** escribiendo un código, y se vincula una sola vez con un PIN de 3
dígitos que crea el administrador.

## Cómo funciona

```
Televisor (APK Turnos TV)
 └── navegador interno a pantalla completa → https://SU-DOMINIO/tv
       ├── sin vincular: pide el PIN de 3 dígitos
       └── vinculado: la cartelera de la sala, en tiempo real
```

- **La APK es un cascarón: se compila UNA vez** (`android-pantalla/`):
  pantalla completa, siempre encendida y horizontal; la campana suena sin tocar
  la pantalla; aviso de versión nueva. Todo el diseño (fondo, colores,
  columnas, textos) llega del servidor: cambiarlo NO obliga a recompilar ni a
  resubir la APK.
- **Se recupera sola, sin tocar el control.** Si `/tv` no carga (sin red,
  servidor caído o reiniciando, error 408/429/5xx, o tarda más de 30 s), la app
  muestra "Reconectando…" y reintenta con espera creciente de 2 s a 30 s (con
  algo de azar, para que los televisores no golpeen el servidor a la vez). Al
  volver la red reintenta en el acto. Una vez cargada, la página reintenta sus
  propias consultas con la misma política (`lib/api/reintento.ts`).
- **Se ve igual que la pantalla del sistema.** La app exige Android System
  WebView 111 o superior (avisa si es más viejo); con eso el CSS de la
  cartelera (desenfoque, `inset`, `gap`, `aspect-ratio`) funciona igual que en
  Chrome, sin respaldos especiales. Se dibuja a 1920 de ancho y se escala.
- **Fondo.** En **Pantalla → Fondo de la pantalla**: foto del hospital (por
  defecto), sin fondo (liso) u otra imagen copiada en `public/img`. Un valor
  vacío en la base (instalación que nunca eligió) es la foto por defecto; el
  fondo liso se guarda como `ninguno` (ver `lib/turnos/fondo-pantalla.ts`).
- **Lo que se ve es la web del servidor.** Los cambios de diseño, columnas,
  abreviaturas o mensaje del pie llegan solos, sin reinstalar nada.
- **Tiempo real sin consultas periódicas.** El televisor mantiene abierta una
  conexión (SSE, `/api/pantallas/stream`) y el servidor le empuja cada cambio
  en el instante en que pasa: el médico pulsa "Siguiente" y la sala lo ve en
  ~100–300 ms. Al reconectar, el servidor reenvía solo lo que el televisor se
  perdió. Ni la app ni `/pantalla` preguntan cada X segundos.
- **Sin internet.** Si se cae el canal, arriba aparece "Sin conexión desde las
  hh:mm" y se va solo al reconectar. El televisor guarda la última cartelera
  SIN nombres ni documentos (solo turnos y consultorios) y, si arranca sin red,
  la muestra hasta que vuelva la conexión. La demostración no guarda nada.
- **Arranque sin internet.** El service worker (`public/sw.js`) guarda SOLO el
  cascarón de `/tv`: su HTML y los archivos estáticos que pidió
  (`/_next/static`, `/img`). Nunca respuestas de `/api` ni nombres. Con red,
  `/tv` siempre viene del servidor; la copia solo se usa si la red falla o el
  servidor da 5xx. La cartelera que se pinta encima es la del día, sin
  nombres (`lib/turnos/pantalla-sin-red.ts`). El resto del sistema no se
  intercepta. Hace falta haber abierto `/tv` con red al menos dos veces (la
  primera instala el service worker; la segunda guarda la copia).
- **Nombres solo con sesión.** `/api/turnos/pantalla` y `/api/turnos/stream`
  exigen sesión de funcionario, y `/pantalla` sin sesión manda a `/tv`: los
  nombres de los pacientes solo salen al televisor vinculado (o al de
  demostración, con datos de prueba).
- **Seguridad.** La sesión del televisor es un token aleatorio en una cookie
  `HttpOnly` que solo sirve para LEER la cartelera. El PIN es fijo, de 3 dígitos,
  para todo el hospital: no vence y el administrador lo ve siempre en
  **Televisores**. Freno: 5 fallos bloquean ESE televisor 10 minutos; 20 fallos
  en total frenan a los equipos nuevos, pero un televisor que ya se vinculó
  alguna vez puede volver a hacerlo (nunca por IP). Desde ahí
  se desvincula cualquier televisor y se desconecta en el acto.
- **PIN de demostración.** La cuenta de demostración genera su propio PIN en
  **Televisores**. Escrito en la misma pantalla del PIN, el televisor muestra el
  hospital de demostración con la franja amarilla "DEMOSTRACIÓN" y su propio
  canal en vivo; nunca datos reales. No queda vinculado: no deja cookie, y al
  recargar, reabrir la app, mandarla al fondo o pulsar "Salir de la
  demostración" vuelve a pedir el PIN. Los PIN de demostración son los "fáciles"
  (000, 123, 987...), que el PIN real no usa nunca: no pueden coincidir. Viven
  en la memoria del servidor y se pierden al reiniciarlo.

## 1. En el servidor (una vez)

Ver `docs/despliegue.md`, sección "Televisores con la app (Android TV)":

1. `npm run db:deploy` (crea las tablas `pantallas` y `pines_pantalla`).
2. Las `location` de nginx: `/api/pantallas/stream`, `/api/consultorio/stream`,
   `/api/pantallas/ingresar` y `/descargas/turnos-tv.apk`.
3. La carpeta de la APK: `sudo mkdir -p /srv/turnos-descargas`.

## 2. La llave de firma (una vez)

La APK se firma con una llave propia. **Sin ella no se pueden publicar
actualizaciones encima de la app instalada.**

1. En Git Bash, desde la carpeta del proyecto:
   `bash android-pantalla/crear-keystore.sh`
2. El script explica qué cuatro secretos crear en GitHub (repositorio →
   Settings → Secrets and variables → Actions → New repository secret):
   `TURNOS_KEYSTORE_BASE64`, `TURNOS_KEYSTORE_CLAVE`, `TURNOS_KEY_ALIAS` y
   `TURNOS_KEY_CLAVE`.
3. **Guarde `turnos-tv.p12` y su clave fuera del PC** (USB, gestor de
   contraseñas). Si se pierden, toca desinstalar y volver a vincular cada
   televisor.

Para una prueba rápida se puede compilar sin la llave: la APK sale con firma de
PRUEBA (sirve para probar, no para distribuir).

## 3. Compilar la APK (sin instalar nada en el PC)

1. Suba el código a GitHub (`git push`).
2. GitHub → pestaña **Actions** → **APK Turnos TV** → **Run workflow**.
3. La dirección ya viene puesta (`https://turnossanrafael.com`). La versión
   es opcional (vacía: `1.1.<número de la ejecución>`).
4. Al terminar (unos 5 minutos) queda un **GitHub Release** `tv-<número>` con
   `turnos-tv.apk` y `turnos-tv.json` (versionCode y versión). También queda
   en **Artifacts**, como antes. Si se compiló sin la llave, el Release sale
   como *pre-release* y la VPS no lo publica.

El número de la ejecución es el `versionCode` de esa APK (sale en el resumen).
Solo hay que recompilar si cambia `android-pantalla/`.

## 4. Publicar la APK y crear el código de Downloader

**Recomendado: desde la VPS, con un solo comando**, siempre en la misma
dirección. Así el código de Downloader no cambia nunca y la app se actualiza
sola desde el aviso.

```sh
# La última APK firmada del GitHub Release:
sudo bash /srv/turnos/deploy/actualizar-apk.sh
# Una en concreto:
sudo bash /srv/turnos/deploy/actualizar-apk.sh tv-12
# Si el repositorio es privado, con un token de SOLO LECTURA
# (fine-grained, "Contents: Read"), nunca escrito en el repositorio. Se teclea
# sin que se vea ni quede en el historial ni en la linea de comandos:
read -rs TURNOS_GITHUB_TOKEN; export TURNOS_GITHUB_TOKEN
sudo --preserve-env=TURNOS_GITHUB_TOKEN bash /srv/turnos/deploy/actualizar-apk.sh
unset TURNOS_GITHUB_TOKEN
```

El repositorio se toma del `origin` de `/srv/turnos` (o de `TURNOS_REPO=dueño/repo`).
El script baja la APK y su versión, rechaza las de firma de PRUEBA y llama a
`publicar-apk.sh`.

**A mano**, con un archivo ya descargado:

```sh
scp turnos-tv-7-firmada.apk root@SU-VPS:/tmp/
ssh root@SU-VPS 'bash /srv/turnos/deploy/publicar-apk.sh /tmp/turnos-tv-7-firmada.apk 7 1.0.7'
```

El script deja la APK en su sitio y anota la versión para el aviso de
actualización (pasos 2 y 3 de la sección 6 en uno).

La dirección queda FIJA: `https://turnossanrafael.com/descargas/turnos-tv.apk`.
El código de Downloader se crea una sola vez con esa dirección y no cambia nunca.

**Alternativa: MediaFire.** Suba la APK y copie el enlace. Funciona, pero cada
versión nueva tiene otro enlace, y por tanto otro código de Downloader. Además
la app no puede instalar sola desde MediaFire: solo avisa.

**El código corto:** entre a `go.aftvnews.com`, pegue la dirección (la de la
VPS o la de MediaFire) y genere el código. Es un número que se escribe en
Downloader.

## 5. Instalar en el televisor

1. **Instale Downloader:** en el televisor, abra Play Store, busque
   "Downloader" (de AFTVnews) e instálela.
2. **Active "fuentes desconocidas" para Downloader:**
   - Android TV: Ajustes → Apps → Seguridad y restricciones → Fuentes
     desconocidas → active **Downloader**.
   - Google TV: si esa opción no aparece, primero active el modo
     desarrollador: Ajustes → Sistema → Acerca de → pulse 7 veces
     "Compilación del SO Android TV". Después siga la ruta de arriba.
3. Abra **Downloader**, escriba el código y pulse **Go**.
   - Con MediaFire se abre su página: pulse el botón de descarga.
4. Cuando termine, pulse **Instalar** y después **Abrir**.
5. **Vincular:** el televisor muestra "Vincular este televisor". En el panel del
   sistema → **Televisores** está el PIN (la primera vez, pulse **Generar
   PIN**). Escriba esos 3 dígitos en el televisor con los números del
   control, o con las flechas y OK. Listo: no vuelve a pedirlo. Póngale
   nombre en la lista ("Sala de espera").
6. Opcional: borre la APK desde Downloader para liberar espacio.

La app se abre sola al encender el televisor donde el sistema lo permite. Si no,
ábrala una vez con el control. Para salir: **ATRÁS dos veces seguidas**.

## 6. Publicar una versión nueva

Solo hace falta si cambia la app en sí (`android-pantalla/`). Los cambios de la
cartelera llegan solos.

1. Compile otra vez (paso 3).
2. En la VPS: `sudo bash /srv/turnos/deploy/actualizar-apk.sh` (deja la APK,
   anota `TURNOS_APK_VERSION_CODE`, `TURNOS_APK_VERSION` y `TURNOS_APK_URL`
   y reinicia el servicio con systemd; si la app corre con PM2, reiníciela
   con `pm2 restart <nombre>`).
3. Cada televisor lo consulta al arrancar y muestra "Hay una versión nueva" →
   **Actualizar** → Android pide **Instalar**. La primera vez pedirá permitir
   que Turnos TV instale aplicaciones.

## Problemas frecuentes

| Lo que se ve | Qué hacer |
|---|---|
| "El navegador interno… es demasiado antiguo" | Actualizar "Android System WebView" desde Play Store. |
| "Sin conexión con el sistema de turnos / Reconectando…" | Revisar el internet del televisor. La app reintenta sola (2 s a 30 s) y reconecta en cuanto vuelve la red. |
| Fondo blanco en vez de la foto | En **Pantalla → Fondo de la pantalla** elegir "Foto del hospital" y guardar. |
| "PIN incorrecto" | Revisar el PIN en **Televisores** (no vence). |
| "Demasiados intentos" | Hubo 5 fallos en ese televisor: esperar 10 minutos. |
| Vuelve a pedir el PIN | Lo desvincularon en **Televisores**: crear un PIN nuevo. |
| No suena la campana | Revisar el volumen del televisor y que el audio esté activo en Pantalla/Ajustes. |
| "Para instalar otra, desinstale la anterior" | La APK anterior tenía otra firma (por ejemplo, una de PRUEBA): desinstalar y volver a vincular. |
