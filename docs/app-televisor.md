# El televisor de la sala: app Turnetix TV y página `/tv`

La cartelera de la sala de espera es la página `https://SU-DOMINIO/tv`. Hay tres
formas de dejarla fija en un televisor, de la mejor a la más sencilla:

| Lo que hay en la sala | Qué se instala |
| --- | --- |
| Televisor con Android TV o Google TV, o un TV Box Android | La app **Turnetix TV** (pasos 4 y 5) |
| Un PC, un mini PC o cualquier equipo con Chrome | La misma página, **instalada como app** (paso 6) |
| Un televisor con otro sistema (Samsung, LG, Hisense…) | Nada: se abre en su navegador (paso 7) |

La app gana en una cosa: se abre sola al encender el televisor.

En todas se vincula igual: el televisor muestra un **código de 6 dígitos** (y un QR,
menos en el paso 7), y el administrador lo escribe en el panel. En el televisor no se escribe
nada.

## Cómo funciona

```
Televisor
 ├── app Turnetix TV (navegador interno a pantalla completa) ┐
 └── Chrome con la página instalada                          ┴→ https://SU-DOMINIO/tv
       ├── sin vincular: código de 6 dígitos y QR
       └── vinculado: la cartelera de su sala, en vivo
```

- **La app es un cascarón.** Todo lo que se ve llega del servidor: cambiar el
  diseño, los colores, los videos o los textos no obliga a instalar nada. Solo
  hay una versión nueva si cambia `android-pantalla/`.
- **Tiempo real.** El televisor mantiene abierta una conexión
  (`/api/screens/stream`) y el servidor le avisa cada llamado en el instante. No
  pregunta cada cierto tiempo.
- **Se recupera sola.** Si `/tv` no carga (sin red, servidor reiniciando, o tarda
  más de 30 s), la app avisa y reintenta con espera creciente, de 2 s a 30 s. Al
  volver la red reintenta en el acto.
- **Sin internet.** El televisor guarda la última cartelera SIN nombres ni
  documentos y la muestra hasta que vuelva la conexión. También arranca sin red:
  el service worker (`public/sw.js`) guarda solo el cascarón de `/tv`, nunca
  respuestas de `/api`. Hace falta haberla abierto con red al menos dos veces.
- **La pantalla no se apaga** mientras la cartelera está a la vista. Fuera de la
  app, el cursor se oculta a los 3 segundos.
- **Seguridad.** Al vincular, el televisor recibe un token que solo sirve para
  LEER su cartelera. Va en la cookie `turnos_televisor`, que la página no puede
  leer (`proxy.ts`). Dura 400 días y se renueva sola cada día que el televisor se
  usa: no vuelve a pedir el código por el paso del tiempo. Desde el panel se
  desvincula en el acto.
- **Una dirección, dos carteleras.** El navegador de un televisor, o uno anterior a
  Chrome 111, recibe en `/tv` una cartelera liviana que sirve el Backend
  (`/api/tv`). Lo decide `proxy.ts` (`lib/televisor/version-liviana.ts`). Para
  probar una u otra: `/tv?version=liviana` y `/tv?version=completa`.
- **Navegador interno.** La app exige Android System WebView 111 o superior y
  avisa si es más viejo.

## 1. En el servidor (una vez)

1. La carpeta de la APK: `sudo mkdir -p /srv/turnetix-descargas`.
2. En nginx, la `location` de `/descargas/turnos-tv.apk` (está en
   `deploy/nginx/turnetix.conf`).
3. En nginx, el canal en vivo del televisor sin búfer; con él, los llamados
   llegarían tarde y de golpe:

   ```nginx
   location = /api/screens/stream {
       limit_conn turnetix_conn_canal 400;
       include snippets/turnetix-proxy.conf;
       proxy_buffering off;
       proxy_cache off;
       proxy_read_timeout 90s;
   }
   ```

4. `NEXTAUTH_URL=https://SU-DOMINIO` en el `.env.local` del Frontend: de ahí sale
   la dirección de descarga.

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

**Si el código cambia de repositorio**, los secretos no se van con él: hay que
crearlos otra vez en el nuevo **con la misma llave**. No genere una nueva.

Sin los secretos, la APK sale con firma de PRUEBA: sirve para probar, no para
distribuir.

## 3. Compilar la APK (sin instalar nada en el PC)

1. GitHub → pestaña **Actions** → **APK Turnos TV** → **Run workflow**.
2. Escriba la dirección del sistema, `https://SU-DOMINIO`, sin barra al final. Se
   pide siempre porque queda fija dentro de la APK. La versión es opcional
   (vacía: `1.3.<versionCode>`).
3. Al terminar (unos 5 minutos) queda un **GitHub Release** `tv-<versionCode>`
   con `turnos-tv.apk` y `turnos-tv.json`. También queda en **Artifacts**. Si se
   compiló sin la llave, el Release sale como *pre-release* y la VPS no lo
   publica.

El `versionCode` es 100 más el número de la ejecución, y solo puede subir: Android
no instala uno menor encima del que ya está.

## 4. Publicar la APK y crear el código de Downloader

Desde la VPS, después de `BACK=/home/Turnetix/TurneTixBackend FRONT=/home/Turnetix/TurneTiFrontend`, con un solo comando (y al final `pm2 restart turnetix-api`). Hacen falta dos datos **del Backend**, porque
es él quien les dice a los televisores qué versión hay: la ruta de su `.env` y el
nombre de su servicio.

```sh
# La última APK firmada del GitHub Release:
sudo bash "$FRONT"/deploy/actualizar-apk.sh "$BACK/.env" turnetix-api
# Una en concreto:
sudo bash "$FRONT"/deploy/actualizar-apk.sh "$BACK/.env" turnetix-api tv-107
```

El script deja la APK en su sitio, anota `SCREEN_APK_VERSION_CODE`,
`SCREEN_APK_VERSION` y `SCREEN_APK_URL` en el `.env` del Backend, lo reinicia y
comprueba que `https://SU-DOMINIO/api/screens/app-version` ya anuncie la versión.
Con PM2 u otro, avisa de que falta reiniciar. Los `TURNOS_APK_*` del `.env.local`
del Frontend ya no se usan: se pueden borrar.

- **Repositorio:** el del `origin` del Frontend, u otro con
  `TURNOS_REPO=dueño/repo`.
- **Repositorio privado:** un token de SOLO LECTURA (fine-grained, «Contents:
  Read»), nunca escrito en el repositorio. Se teclea sin que se vea ni quede en el
  historial:

  ```sh
  read -rs TURNOS_GITHUB_TOKEN; export TURNOS_GITHUB_TOKEN
  sudo --preserve-env=TURNOS_GITHUB_TOKEN bash "$FRONT"/deploy/actualizar-apk.sh "$BACK/.env" turnetix-api
  unset TURNOS_GITHUB_TOKEN
  ```

- **A mano**, con un archivo ya descargado:

  ```sh
  sudo bash "$FRONT"/deploy/publicar-apk.sh /tmp/turnos-tv-107-firmada.apk 107 1.3.107 "$BACK/.env" turnetix-api
  ```

La dirección es siempre `https://SU-DOMINIO/descargas/turnos-tv.apk`. **El código
de Downloader** se crea una sola vez: entre a `go.aftvnews.com`, pegue esa
dirección y genere el código. Es el número que se escribe en el televisor, y no
cambia con las versiones.

## 5. Instalar la app en el televisor

1. **Instale Downloader** (de AFTVnews) desde Play Store.
2. **Permítale instalar apps:**
   - Android TV: Ajustes → Apps → Seguridad y restricciones → Fuentes
     desconocidas → active **Downloader**.
   - Google TV: si esa opción no aparece, active primero el modo desarrollador:
     Ajustes → Sistema → Acerca de → pulse 7 veces «Compilación del SO Android
     TV». Después, la ruta de arriba.
3. Abra **Downloader**, escriba el código y pulse **Go**. Al terminar, pulse
   **Instalar** y después **Abrir**.
4. **Permita el arranque.** A los pocos segundos la app pregunta **«¿Abrir Turnetix
   TV sola al encender el televisor?»**. Pulse **Permitir**, active Turnetix TV en
   **«Mostrar sobre otras aplicaciones»** y vuelva con **ATRÁS**. Sin ese permiso,
   Android 10 o más nuevo no la deja abrirse sola.
   - La pregunta se quita al minuto y sale como mucho tres veces, una cada vez que
     se abre la app. Con **Ahora no** no vuelve a salir: el permiso se da a mano en
     los ajustes del televisor, en el acceso especial de las aplicaciones.
   - No sale en Android 9 o anterior, que no lo necesita, ni en los equipos con muy
     poca memoria (Android Go), que no lo conceden: ahí se abre con el control.
5. **Vincule el televisor.** Muestra un código de 6 dígitos y un QR. En el panel,
   Ajustes → Sala de espera → Televisores:
   - televisor nuevo: **Vincular televisor**, en su sala;
   - uno que ya existe: **Agregar dispositivo**, en su sección Dispositivos.

   Con el celular basta escanear el QR y entrar al panel. El código se renueva
   solo; al vincular, el televisor pasa a la cartelera sin tocar nada.
6. **Pruébelo:** desenchufe y enchufe el televisor, y después apáguelo y enciéndalo
   con el control. Las dos veces tiene que volver solo a la cartelera.

Para salir de la app: **ATRÁS dos veces seguidas**. Así no vuelve sola al frente
hasta que se abra otra vez.

## 6. Sin la app: la página instalada en Chrome

1. Abra `https://SU-DOMINIO/tv` en Chrome.
2. Menú **⋮ → Instalar página como app** (según la versión de Chrome, dentro del
   submenú de guardar y compartir).
3. Se instala **Turnetix TV**: abre la cartelera a pantalla completa, sin barras.
4. Vincúlela como en el paso 5 de arriba. Si sale **Activar sonido**, tóquelo una
   vez.
5. En los ajustes del equipo, quite la suspensión y el protector de pantalla, y
   haga que la app se abra al iniciar sesión.

Desde el resto del sistema (por ejemplo, el inicio de sesión) se instala otra app
distinta: el panel.

## 7. En el navegador del televisor (Samsung, LG y otros)

Es la segunda opción: sirve sin comprar nada, pero el televisor no abre la página
solo al encender, salvo que su navegador permita ponerla como página de inicio.

1. Abra el navegador del televisor y escriba `SU-DOMINIO/tv`.
2. Escriba en el panel el código de 6 dígitos que muestra (paso 5 de arriba).
3. Pulse **OK** en el control para activar el sonido. Hay que hacerlo cada vez que
   se abre la página: los navegadores no dejan sonar una página que nadie ha tocado.
4. Guarde la página como favorita o como página de inicio, y quite el apagado
   automático y el protector de pantalla del televisor.

## 8. Publicar una versión nueva

Solo hace falta si cambia la app en sí (`android-pantalla/`).

1. Compile otra vez (paso 3).
2. En la VPS, el comando del paso 4.
3. Cada televisor lo pregunta al arrancar y avisa → **Actualizar** → Android pide
   **Instalar**. La primera vez pide además permitir que Turnetix TV instale
   aplicaciones; al darlo, sigue sola, y se vuelve a abrir al terminar. Si nadie
   contesta, el aviso se quita al minuto y la cartelera sigue.

**Televisores con una versión anterior a la 1.3:** preguntan en una dirección que
ya no existe y no se enteran. Instale la nueva encima, una vez, con Downloader y el
mismo código.

## Problemas frecuentes

| Lo que se ve | Qué hacer |
| --- | --- |
| Pantalla en blanco en el navegador del televisor | Abrir `SU-DOMINIO/tv?version=liviana`. Si así funciona, ese navegador no se reconoció: anotar marca y modelo para agregarlo. |
| «Internal Server Error» en el navegador del televisor | El Backend no respondía al abrir la página. Recargarla cuando vuelva: esta versión no reintenta sola si falla al abrir. |
| Se queda en «Cargando la cartelera…» | El navegador es demasiado viejo también para la liviana: usar un TV Box con la app. |
| Al encender queda en el menú del televisor | Falta el permiso «Mostrar sobre otras aplicaciones» (paso 5.4). |
| Avisa de que la fecha está mal | Poner la fecha y la hora automáticas en los ajustes del televisor. Reintenta sola. |
| «No se pudo comprobar la seguridad de la conexión…» | El certificado del dominio está mal o vencido: revisarlo en el servidor. La app nunca lo salta, y reintenta sola. |
| «El navegador interno… es demasiado antiguo» | Actualizar «Android System WebView» desde Play Store. |
| «Este televisor tiene Android…, demasiado antiguo» | No se puede actualizar: conectar un TV Box con Android 7 o más nuevo, o un computador con Chrome. |
| «Sin conexión con el sistema de turnos» | Revisar el internet del televisor. Reintenta sola. |
| Vuelve a pedir el código | Lo desvincularon en el panel, o se borraron los datos de la app o del navegador. Vincularlo otra vez. |
| «Se pidieron muchos códigos seguidos» | Esperar: el código nuevo sale solo. |
| No suena el llamado | Revisar el volumen del televisor, «Anunciar en voz alta» en su dispositivo y Ajustes → Sala de espera → Sonido y voz. |
| No avisa de la versión nueva | Abrir `https://SU-DOMINIO/api/screens/app-version`: tiene que responder el `versionCode` publicado. |
| «App no instalada» o pide desinstalar la anterior | La instalada tiene otra firma (por ejemplo, una de PRUEBA) o un `versionCode` mayor. Con otra firma hay que desinstalarla y volver a vincular. |
| Desde `/tv` se instala el panel y no la cartelera | Quitar esa app, recargar `/tv` e instalar de nuevo. |
