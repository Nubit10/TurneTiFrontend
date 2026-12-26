# Poner Turnetix en una VPS, paso a paso

Instala los dos proyectos (Backend y Frontend), la base, las voces y el HTTPS en un
servidor **nuevo**. Los comandos van en orden y se copian tal cual. Los televisores, después,
en [app-televisor.md](app-televisor.md).

## Cómo queda

```
internet ── nginx (443, HTTPS) ──► Frontend 127.0.0.1:3000 ──► API 127.0.0.1:3010 ──► PostgreSQL
                              └──► /api/v1/integration/* directo a la API
```

| Qué | Dónde |
| --- | --- |
| Backend (API) y sus voces | `/srv/turnos-api`, servicio `turnos-api` |
| Frontend | `/srv/turnos`, servicio `turnos` |
| Archivos del soporte técnico | `/srv/turnos-archivos` |
| APK del televisor | `/srv/turnos-descargas` |
| Copias de seguridad | `/var/backups/turnetix` |

Solo nginx se ve desde afuera. Si algo entra al 3000, al 3010 o al 5432 sin pasar por él, los
límites por IP no sirven.

## Qué hace falta antes

- **Una VPS con Ubuntu 24.04**, de 64 bits: 2 núcleos, 4 GB de memoria y 40 GB de disco. Con 2 GB
  alcanza justo; las voces solas ocupan unos 550 MB.
- **Un dominio** con un registro `A` que apunte a la IP de la VPS. No cree un registro `AAAA`.
- **El código de los dos proyectos en GitHub**, en `main`. Se instala lo que está allá, no lo de su PC.
- **Una cuenta de Cloudinary**, para el logo, las fotos y los videos. La gratuita sirve para empezar.
  Sin ella todo lo demás funciona.

## 1. Entrar y preparar el servidor

Desde su PC, con la IP de la VPS:

```bash
ssh root@IP-DE-LA-VPS
```

Ya adentro, y durante toda la guía, como `root`:

```bash
apt-get update && apt-get -y upgrade
apt-get install -y curl git nginx certbot ffmpeg postgresql ufw openssl nano
timedatectl set-timezone America/Bogota
```

Node 24, que lo piden los dos proyectos:

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x -o /tmp/node.sh
bash /tmp/node.sh
apt-get install -y nodejs
node -v
```

Debe decir `v24` o más.

Memoria de respaldo, para que compilar no la agote:

```bash
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

Firewall: solo el acceso por SSH y la web.

```bash
ufw default deny incoming
ufw allow OpenSSH
ufw allow 80,443/tcp
ufw --force enable
```

El usuario que corre los programas, sin contraseña ni permisos de administrador, y sus carpetas:

```bash
adduser --disabled-password --gecos "" turnos
install -d -o turnos -g turnos /srv/turnos /srv/turnos-api /srv/turnos-descargas
install -d -o turnos -g turnos -m 700 /srv/turnos-archivos
```

## 2. Traer el código

Los repositorios son privados: la VPS necesita una llave de solo lectura para cada uno.

```bash
sudo -H -u turnos bash -c '
mkdir -p ~/.ssh && chmod 700 ~/.ssh
ssh-keygen -q -t ed25519 -N "" -C vps-backend  -f ~/.ssh/backend
ssh-keygen -q -t ed25519 -N "" -C vps-frontend -f ~/.ssh/frontend
cat > ~/.ssh/config <<FIN
Host github-backend
  HostName github.com
  User git
  IdentityFile ~/.ssh/backend
  IdentitiesOnly yes
Host github-frontend
  HostName github.com
  User git
  IdentityFile ~/.ssh/frontend
  IdentitiesOnly yes
FIN
chmod 600 ~/.ssh/config
echo "--- BACKEND";  cat ~/.ssh/backend.pub
echo "--- FRONTEND"; cat ~/.ssh/frontend.pub'
```

En GitHub, en **cada** repositorio: Settings → Deploy keys → Add deploy key. Pegue su línea y **no**
marque «Allow write access»: la de BACKEND en `TurneTixBackend` y la de FRONTEND en `TurneTiFrontend`.
Después:

```bash
cd /tmp
sudo -H -u turnos git clone git@github-backend:Nubit10/TurneTixBackend.git /srv/turnos-api
sudo -H -u turnos git clone git@github-frontend:Nubit10/TurneTiFrontend.git /srv/turnos
```

La primera vez pregunta si confía en `github.com`: responda `yes`.

## 3. La base de datos

En la misma ventana (la clave se usa otra vez en el paso 4):

```bash
CLAVE_DB=$(openssl rand -hex 24)
cd /tmp
sudo -u postgres psql -c "CREATE ROLE turnetix LOGIN PASSWORD '$CLAVE_DB'"
sudo -u postgres createdb -O turnetix -T template0 -E UTF8 --locale=C.UTF-8 --locale-provider=icu --icu-locale=es-CO turnetix
PGPASSWORD=$CLAVE_DB psql -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -U turnetix -d turnetix -f /srv/turnos-api/scripts/sql/esquema-inicial.sql
```

El último comando crea todas las tablas. **Es obligatorio**: en producción la API no las crea sola.
No debe mostrar ningún `ERROR`. Los archivos `specNN-….sql` no se corren en una base nueva: ya van
incluidos.

¿Quiere llevar los datos de su PC? No corra el último comando; vaya a
[Llevar la base de su PC](#llevar-la-base-de-su-pc).

## 4. El Backend

Cambie `turnetix.com` por su dominio, sin `https://`, y siga en la misma ventana:

```bash
DOMINIO=turnetix.com
```

```bash
cat > /srv/turnos-api/.env <<FIN
STAGE=prod
PORT=3010
HOST=127.0.0.1
TRUST_PROXY=1
CORS_ORIGINS=https://$DOMINIO

DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=turnetix
DB_USERNAME=turnetix
DB_PASSWORD=$CLAVE_DB

JWT_SECRET=$(openssl rand -hex 32)
JWT_EXPIRES_IN=2h
SECRETS_KEY=$(openssl rand -hex 32)

SEED_SUPER_ADMIN_USERNAME=superadmin
SEED_SUPER_ADMIN_PASSWORD=$(openssl rand -hex 10)

SUPPORT_FILES_DIR=/srv/turnos-archivos

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
FIN
chown turnos:turnos /srv/turnos-api/.env && chmod 600 /srv/turnos-api/.env
```

Ponga las tres de Cloudinary (en su página: Settings → API Keys). Se guarda con Ctrl+O, Enter, y se
sale con Ctrl+X:

```bash
nano /srv/turnos-api/.env
```

**Guarde una copia de `SECRETS_KEY` fuera de la VPS y no la cambie nunca**: con ella se cifran las
llaves de las integraciones y los PIN de los médicos.

Instalar y compilar:

```bash
sudo -H -u turnos bash -c 'cd /srv/turnos-api && npm ci --no-audit --no-fund && npm run build'
```

## 5. Las voces

Descarga unos 400 MB, una sola vez. No tiene llaves ni mensualidad, y después no usa internet.

```bash
sudo -H -u turnos bash -c 'cd /srv/turnos-api && npm run voz:instalar'
sudo -H -u turnos bash -c 'cd /srv/turnos-api && npm run voz:probar'
```

El segundo comando dice cuánto tarda cada voz en esta VPS; lo normal es de 1 a 2 segundos. Cada audio
se prepara cuando llega el paciente, así que al llamarlo ya está listo. ffmpeg, del paso 1, hace que
pese menos. Cambiar o agregar voces: `docs/VOZ-VPS.md` del Backend.

## 6. Encender el Backend

```bash
install -m 644 /srv/turnos-api/deploy/turnos-api.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now turnos-api
sleep 10; journalctl -u turnos-api -n 40 --no-pager | grep -E "Voz|administrador|Planes|corriendo|WARN|ERROR"
```

Deben salir estas cuatro líneas y ningún `ERROR`:

```
Voz del servidor lista (Supertonic, 4 voces, audio mp3).
Super administrador "superadmin" creado.
Planes de partida creados: 2.
App corriendo en 127.0.0.1:3010
```

## 7. El Frontend

En la misma ventana (usa `$DOMINIO`):

```bash
cat > /srv/turnos/.env.local <<FIN
TURNOS_API_URL=http://127.0.0.1:3010
NEXTAUTH_URL=https://$DOMINIO
NEXT_PUBLIC_BASE_URL=https://$DOMINIO
NEXTAUTH_SECRET=$(openssl rand -hex 32)
FIN
chown turnos:turnos /srv/turnos/.env.local && chmod 600 /srv/turnos/.env.local
sudo -H -u turnos bash -c 'cd /srv/turnos && npm ci --no-audit --no-fund && npm run build'
install -m 644 /srv/turnos/deploy/turnos.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now turnos
sleep 5; curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/
```

Debe decir `200`. Lo que empieza por `NEXT_PUBLIC_` y `TURNOS_HSTS` se lee al compilar: si lo cambia,
repita `npm run build`.

## 8. El HTTPS y nginx

El dominio ya debe apuntar a la VPS. Primero el certificado; pide un correo y aceptar sus términos:

```bash
certbot certonly --webroot -w /var/www/html -d $DOMINIO --deploy-hook "systemctl reload nginx"
```

Después, el sitio:

```bash
cp /srv/turnos/deploy/nginx/turnos-proxy.conf /etc/nginx/snippets/
sed "s/DOMINIO-DEL-SISTEMA/$DOMINIO/g" /srv/turnos/deploy/nginx/turnos.conf > /etc/nginx/sites-available/turnos
ln -sf /etc/nginx/sites-available/turnos /etc/nginx/sites-enabled/turnos
rm -f /etc/nginx/sites-enabled/default
sed -i 's/worker_connections .*/worker_connections 8192;/' /etc/nginx/nginx.conf
grep -q worker_rlimit_nofile /etc/nginx/nginx.conf || sed -i '1i worker_rlimit_nofile 20000;' /etc/nginx/nginx.conf
nginx -t && systemctl reload nginx
certbot renew --dry-run
```

`nginx -t` debe decir `test is successful`, y el último comando, que la renovación de prueba salió
bien. El certificado se renueva solo.

## 9. Copias de seguridad

Una cada noche a las 2:00, con las de los últimos 14 días:

```bash
echo '0 2 * * * root bash /srv/turnos-api/deploy/respaldar.sh >> /var/log/turnetix-respaldo.log 2>&1' > /etc/cron.d/turnetix
bash /srv/turnos-api/deploy/respaldar.sh
```

Quedan en la misma VPS: si se daña, se pierden con ella. Bájelas a su PC cada semana, desde el PC:

```bash
scp -r root@IP-DE-LA-VPS:/var/backups/turnetix .
```

## 10. Entrar por primera vez

La contraseña del super administrador que se creó sola:

```bash
grep SEED_SUPER_ADMIN_PASSWORD /srv/turnos-api/.env
```

1. Entre en `https://SU-DOMINIO/auth/login` con `superadmin`.
2. En Usuarios → «Mi contraseña», ponga una suya. Luego borre la del archivo; no se vuelve a usar:

   ```bash
   sed -i 's/^SEED_SUPER_ADMIN_PASSWORD=.*/SEED_SUPER_ADMIN_PASSWORD=/' /srv/turnos-api/.env
   ```

3. En Planes, revise los precios.
4. En Clientes → «Nuevo cliente», cree la primera institución.
5. Entre con su administrador. En Ajustes → Sala de espera → Sonido y voz → Voz, elija una y óigala.

## Comprobar que quedó bien

```bash
curl -I https://$DOMINIO/                                              # 200, sin versión de nginx ni X-Powered-By
curl -s -o /dev/null -w "%{http_code}\n" https://$DOMINIO/api/docs     # 404
curl -s https://$DOMINIO/api/v1/integration/spec | head -c 200         # baseUrl con el dominio
ss -ltnp | grep -E ':(3000|3010|5432) '                                # las tres, solo en 127.0.0.1 o [::1]
systemctl is-active turnos turnos-api nginx postgresql                 # cuatro veces «active»
```

- La API debe ver la IP de cada quien. Después de entrar, este comando muestra su IP, no 127.0.0.1:

  ```bash
  sudo -u postgres psql turnetix -c 'SELECT "occurredAt", ip FROM security_events ORDER BY "occurredAt" DESC LIMIT 5'
  ```

- Reinicie la VPS una vez (`reboot`): todo debe volver solo.
- Vincule un televisor en `https://SU-DOMINIO/tv` y haga un llamado: debe verse y oírse.

**HSTS, al final.** Cuando todos entren bien por HTTPS, incluidos los televisores, agregue
`TURNOS_HSTS=1` a `/srv/turnos/.env.local`, compile otra vez y reinicie `turnos`. No se puede deshacer
desde el servidor.

## Actualizar a una versión nueva

Con los cambios ya en GitHub, primero el Backend y enseguida el Frontend:

```bash
bash /srv/turnos-api/deploy/actualizar.sh
bash /srv/turnos/deploy/actualizar.sh
```

Si la versión trae cambios en la base, se le dicen sus archivos de `scripts/sql`, en orden:

```bash
bash /srv/turnos-api/deploy/actualizar.sh spec67-ejemplo.sql
```

El primero hace una copia de la base antes de tocarla. Hágalo fuera del horario de atención: el sistema
se apaga alrededor de un minuto.

## Llevar la base de su PC

Lleva **todo**: clientes, usuarios, contraseñas y datos de prueba. Para empezar limpio, use el paso 3.

1. En su PC, en PowerShell (sin `>`, que en PowerShell daña el archivo):

   ```powershell
   docker exec DigiTurnoDB pg_dump -U postgres -Fc -f /tmp/turnetix.dump digiturno
   docker cp DigiTurnoDB:/tmp/turnetix.dump .
   scp turnetix.dump root@IP-DE-LA-VPS:/tmp/
   ```

2. En la VPS, en lugar del último comando del paso 3:

   ```bash
   PGPASSWORD=$CLAVE_DB pg_restore --no-owner --no-privileges --exit-on-error -h 127.0.0.1 -U turnetix -d turnetix /tmp/turnetix.dump
   rm /tmp/turnetix.dump
   ```

3. En el paso 4, `SECRETS_KEY` debe ser la **misma** del `.env` de su PC (si allá está vacía, su
   `JWT_SECRET`). Con otra, los PIN de los médicos y las llaves de las integraciones dejan de servir.
4. No se crea otro super administrador: sigue el de su PC, con su contraseña. Cambie las contraseñas de
   prueba antes de abrirlo al público.

## Volver a una copia

Reemplaza todo lo que hay por lo de esa copia. Hágalo solo si está seguro de cuál es:

```bash
ls -lh /var/backups/turnetix
systemctl stop turnos-api
bash /srv/turnos-api/deploy/respaldar.sh
clave=$(sed -n 's/^DB_PASSWORD=//p' /srv/turnos-api/.env)
PGPASSWORD=$clave pg_restore --clean --if-exists --no-owner --exit-on-error -h 127.0.0.1 -U turnetix -d turnetix /var/backups/turnetix/base-FECHA.dump
systemctl start turnos-api
```

La copia debe ser de la misma versión del código. Pruébelo una vez, antes de necesitarlo.

## Si algo falla

| Se ve | Qué hacer |
| --- | --- |
| Cualquier error de la API | `journalctl -u turnos-api -n 50` |
| Cualquier error de las páginas | `journalctl -u turnos -n 50` |
| 502 al abrir el dominio | El Frontend está apagado: `systemctl status turnos` |
| «Sin conexión con el servidor» | La API está apagada, o `TURNOS_API_URL` está mal |
| `relation "users" does not exist` | Faltó el último comando del paso 3 |
| La API no arranca y nombra `JWT_SECRET` | Tiene menos de 32 letras |
| `password authentication failed` | `DB_PASSWORD` no es la del paso 3 |
| Se entra y vuelve al ingreso | `NEXTAUTH_URL` no es exactamente `https://SU-DOMINIO` |
| `npm run build` se corta con `Killed` | Falta memoria: la de respaldo del paso 1 |
| «Voz del servidor apagada» | Repita el paso 5 y reinicie `turnos-api` |
| No se puede subir el logo o un video | Faltan las tres de Cloudinary; al ponerlas, `systemctl restart turnos-api` |

## La IP del cliente

De la IP salen los frenos y el registro de seguridad. La escribe nginx con
`proxy_set_header X-Forwarded-For $remote_addr;`, que **reemplaza** lo que mande el
cliente. `$proxy_add_x_forwarded_for`, el de casi todos los tutoriales, deja falsificarla.

Con un CDN delante (Cloudflare), `$remote_addr` es la del CDN: hay que configurar
`set_real_ip_from` con sus rangos y `real_ip_header CF-Connecting-IP`. Sin CDN, no se pone.

En nginx, una `location` con un solo `proxy_set_header` pierde todos los de arriba: por
eso van juntos en `turnos-proxy.conf` y cada `location` lo incluye.

## Los límites

Un hospital entero sale a internet por una sola IP. Por eso los topes por IP son altos y la
protección fina va por cuenta, por equipo y por persona.

| Qué | nginx (por IP) | API |
| --- | --- | --- |
| Páginas y API | 60/s, ráfaga 300 | 3000 peticiones y 600 cambios por minuto; 120 cambios por persona |
| Entrar | 10/s, ráfaga 50 | 8 fallos por cuenta y red, 50 por cuenta, 300 por red, en 15 min |
| Informes | 2/s, ráfaga 20 | Por persona y por red; 4 a la vez |
| Canales en vivo | 400 abiertos | 600 aperturas por minuto por red |
| Cuerpo de la petición | 1 MB; 11 MB el reporte de citas; 52 MB videos y soporte | Lo mismo por archivo, y solo con sesión |
| Integraciones | 60/s, ráfaga 120 | Por llave; 3 WebSocket por conexión y 20 por red |

Los números de tamaño están en `lib/seguridad/tamano-de-la-peticion.ts` y en `turnos.conf`:
se cambian juntos.
