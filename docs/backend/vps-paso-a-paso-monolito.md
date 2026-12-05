# Montar el sistema en la VPS, paso a paso

Todo lo que hace falta ya está en el repositorio (`deploy/`). Este es el orden.
Tiempo estimado: una hora, la mayor parte esperando a que instale y compile.

## Antes (desde el PC)

1. **Subir el código a GitHub.** El instalador descarga el proyecto desde ahí:
   ```sh
   git add -A
   git commit -m "App del televisor y despliegue en VPS"
   git push origin main
   ```
2. **Comprar el dominio** y, en el panel del proveedor del dominio, crear un
   registro **A** con el nombre que vaya a usar (por ejemplo `turnos`) apuntando a
   la IP de la VPS. Puede tardar de minutos a un par de horas en propagar.
   Se comprueba con `nslookup turnos.suhospital.co`.
3. **Crear la VPS en Contabo** con **Ubuntu 24.04**, región US East. Contabo
   envía por correo la IP y la contraseña de root.

## En la VPS

4. Entrar por SSH (desde PowerShell o Git Bash):
   ```sh
   ssh root@IP-DE-LA-VPS
   ```
5. Descargar y ejecutar el instalador:
   ```sh
   curl -fsSL https://raw.githubusercontent.com/yisus1624/Sistema-de-Turnos/main/deploy/instalar-vps.sh -o instalar-vps.sh
   bash instalar-vps.sh
   ```
   Pregunta al principio:
   - el dominio y un correo (para el certificado HTTPS);
   - usuario y contraseña del administrador y del operador (12 caracteres o más);
   - si se copian los datos de Supabase. Para eso pide la `DIRECT_URL` del `.env`
     actual (la de puerto 5432). Con eso la VPS arranca con las citas,
     consultorios, médicos, PIN y cuentas que hay hoy.

   Después hace todo solo: PostgreSQL 17, Node.js 22, nginx, HTTPS,
   firewall, la base, migraciones, compilación, servicio y copia de
   seguridad diaria.
6. Abrir `https://SU-DOMINIO` y entrar con el administrador.
7. **Probar:** abrir `https://SU-DOMINIO/pantalla` en otra pestaña (con la sesion iniciada), llamar un
   turno desde un consultorio y ver que aparece al instante.

## La app del televisor

8. **Crear la llave de firma** (una vez, en el PC con Git Bash):
   `bash android-pantalla/crear-keystore.sh`, y crear en GitHub los 4 secretos
   que indica. **Guardar `turnos-tv.p12` y su clave fuera del PC.**
9. **Compilar:** GitHub → Actions → **APK Turnos TV** → Run workflow →
   dirección `https://SU-DOMINIO`. Descargar el artifact y descomprimirlo.
10. **Publicarla en la VPS:**
    ```sh
    scp turnos-tv-N-firmada.apk root@IP-DE-LA-VPS:/tmp/
    ssh root@IP-DE-LA-VPS 'bash /srv/turnos/deploy/publicar-apk.sh /tmp/turnos-tv-N-firmada.apk N 1.0.0'
    ```
    (`N` es el número de la ejecución de GitHub, el que va en el nombre del archivo.)
11. **Código de Downloader:** en `go.aftvnews.com` pegar
    `https://SU-DOMINIO/descargas/turnos-tv.apk` y crear el código. Sirve para
    siempre: las versiones nuevas se publican en la misma dirección.
12. **En el televisor:** instalar Downloader, activar "fuentes desconocidas",
    escribir el código, instalar y abrir. Luego, en el sistema →
    **Televisores** → **Generar PIN** (una sola vez), y escribir el PIN en el televisor.
    Detalle en [app-televisor.md](app-televisor.md).

## La voz del llamado (Piper)

El televisor dice el llamado con una voz que genera la VPS (Piper, sin
internet), la misma en todas las salas. Es opcional: sin ella el sistema
funciona y cada televisor usa su respaldo (la voz de Android de la app, o la
campana).

**Dónde corre la app.** El script deduce la carpeta del proyecto de donde
está él mismo (`deploy/..`), así que sirve igual en las dos formas de
montarlo:

| Montaje | Carpeta | Cómo corre | Archivo de variables |
|---|---|---|---|
| VPS actual del hospital | `/home/sistema-turnos` | pm2, app `turnos` (`next start`) | `.env.local` si existe, si no `.env` |
| Instalación nueva con `deploy/instalar-vps.sh` | `/srv/turnos` | systemd, `deploy/turnos.service` | `.env.local` (`EnvironmentFile`) |

1. **El sha256 del motor ya viene fijo** en `deploy/instalar-voz.sh`
   (`PIPER_SHA256`, calculado sobre la descarga de la release oficial
   `2023.11.14-2`, 25,2 MB). La verificación es obligatoria: si el archivo
   descargado no coincide, el script se detiene y no instala nada. La voz
   también trae sus checksums fijos.
2. **Instalar** (en la VPS, como root; en la VPS actual):
   ```sh
   sudo bash /home/sistema-turnos/deploy/instalar-voz.sh
   ```
   (en una instalación nueva: `sudo bash /srv/turnos/deploy/instalar-voz.sh`).
   Descarga y verifica Piper `2023.11.14-2` (linux x86_64) en
   `/opt/piper/2023.11.14-2/` y la voz `es_MX-ald-medium` en
   `/opt/piper/voces/`, y escribe en el archivo de variables del proyecto
   (`.env.local` si existe, si no `.env`; si no hay ninguno crea
   `.env.local` y lo avisa):
   ```
   PIPER_BIN=/opt/piper/2023.11.14-2/piper/piper
   PIPER_MODEL=/opt/piper/voces/es_MX-ald-medium.onnx
   ```
   Luego genera una frase de prueba como el usuario dueño de la carpeta del
   proyecto (se puede forzar con `USUARIO_APP=...`) y reinicia:
   - si pm2 tiene la app `turnos`: `pm2 restart turnos --update-env`, como
     el usuario que corre el daemon de pm2. Si pm2 tiene `PIPER_BIN` o
     `PIPER_MODEL` en su propio entorno, el script lo avisa: esas mandan
     sobre el archivo y hay que quitarlas. Si pm2 está instalado con nvm y
     root no lo encuentra, ejecutar con `PM2_BIN=/ruta/de/pm2`;
   - si no, y existe `turnos.service`: `systemctl restart turnos`;
   - si no, solo avisa que hay que reiniciar a mano.

   Se puede volver a ejecutar sin riesgo: lo verificado no se descarga otra
   vez y las variables no se duplican.
3. **Opcional, audio más liviano:** `apt-get install -y ffmpeg` y reiniciar la
   app. Con ffmpeg el audio sale en **MP3 de 48 kbps, que es el formato por
   defecto y no necesita libopus** (el ffmpeg de Ubuntu lo trae). Opus solo con
   `VOZ_FORMATO=opus` en el archivo de variables, y requiere un ffmpeg con
   libopus. Sin ffmpeg, o si una conversión falla, sale en WAV. El sistema lo
   detecta solo al arrancar.
4. **Probar:** Ajustes → Voz del llamado → "Probar en los TV".

Las variables se leen al arrancar el proceso, no al compilar: no hace falta
tocar `next.config` ni recompilar. Con pm2, `next start` las lee del
`.env.local`/`.env` de la carpeta del proyecto (lo que esté en el entorno
de pm2 manda sobre el archivo). Con systemd (`deploy/turnos.service`) las
toma de `EnvironmentFile=/srv/turnos/.env.local`.

**Latencia.** Al registrar la llegada en admisiones, el servidor genera en
segundo plano el audio con el que se llamará a ese paciente (baja prioridad:
nunca ocupa los dos procesos de Piper, y un llamado real pasa siempre
delante). La frase de prueba se prepara al arrancar y al guardar la
configuración. A medianoche se borran todos los audios y textos del día.

**Opciones de Piper que usa el sistema** (`lib/voz/piper.ts`): `--model`,
`--output_raw` (PCM de 16 bits por la salida estándar, sin archivos
temporales) y `--length_scale` (1 / velocidad de Ajustes). Las tres están en
el README y en `piper --help` de la versión `2023.11.14-2`. El repositorio
`rhasspy/piper` quedó archivado y el proyecto siguió como
`OHF-Voice/piper1-gpl` (otra interfaz, en Python): **no cambiar a esa
versión sin revisar `lib/voz/piper.ts`**.

### Licencias (revisar con jurídica antes de producción)

| Pieza | Licencia | Nota |
|---|---|---|
| Piper 2023.11.14-2 (motor) | MIT | El paquete trae espeak-ng (GPL-3.0) para la fonética; se usa como programa aparte, sin modificarlo. |
| Modelo `es_MX-ald-medium` | MIT (repositorio `rhasspy/piper-voices`) | |
| Dataset de la voz (`rmcpantoja/Ald_Mexican_Spanish_speech_dataset`) | Unlicense (dominio público) | |
| Modelo base del ajuste fino (`es_ES-davefx-medium`) | Dataset CC0 | |
| Base de `davefx` (`en_US-lessac-medium`) | Dataset Lessac / Blizzard 2013 | **Riesgo**: ese dataset se publicó con licencia orientada a investigación. La voz en español no contiene sus grabaciones, pero hereda pesos de ese entrenamiento. Para uso institucional sin ánimo de lucro el riesgo es bajo; dejar constancia y validarlo con jurídica. |

Se eligió `es_MX-ald-medium` porque es la voz "medium" de español
latinoamericano (`es_MX-claude-high` es "high": más pesada y lenta en una VPS
sin GPU) y su dataset es de dominio público.

## Después

| Para | Comando (en la VPS, como root) |
|---|---|
| Ver el log en vivo | `journalctl -u turnos -f` |
| Reiniciar | `systemctl restart turnos` (en la VPS actual, con pm2: `pm2 restart turnos`) |
| Subir una versión nueva del código (después de `git push`) | `bash /srv/turnos/deploy/actualizar.sh` |
| Instalar o reparar la voz del llamado | `bash /srv/turnos/deploy/instalar-voz.sh` (en la VPS actual: `bash /home/sistema-turnos/deploy/instalar-voz.sh`) |
| Publicar una APK nueva | `bash /srv/turnos/deploy/publicar-apk.sh <apk> <N> <version>` |
| Ver las copias de la base | `ls /var/backups/turnos` |

Cuando todo funcione por HTTPS, encender HTTPS obligatorio: en
`/srv/turnos/.env.local` poner `TURNOS_HSTS=1` y ejecutar
`bash /srv/turnos/deploy/actualizar.sh` (se lee al compilar). Ver
[despliegue.md](despliegue.md), sección 2.
