# Turnetix en demo.cliqcut.com

Instala Turnetix en la VPS donde ya funcionan otros sistemas, sin tocarlos:

| Sistema | Puerto | nginx | PM2 |
| --- | --- | --- | --- |
| Turnero de un solo cliente (`turnossanrafael.com`) | 3000 | `turnos` | `turnos` |
| Grafana | 3001 | `grafana` | — |
| CliqCut | 3002 | `cliqcut-web` | el suyo |
| **Turnetix, Frontend** | **3100** | **`turnetix`** | **`turnetix-web`** |
| **Turnetix, Backend** | **3010** | (el mismo) | **`turnetix-api`** |

Todo se corre como `root`, en orden. **Nunca use `pm2 restart all`, `pm2 delete all`, `pm2 kill` ni
`apt-get upgrade`**: afectan a los otros sistemas.

## 1. Encontrar los dos proyectos

Busca dónde quedaron y lo guarda para los demás pasos:

```bash
buscar() { find /home /root /srv /opt /var/www -maxdepth 5 -path '*/.git/config' -exec grep -liE "$1" {} + 2>/dev/null | head -n 1 | sed 's|/.git/config$||'; }
printf 'FRONT="%s"\nBACK="%s"\nexport PATH=/opt/node24/bin:$PATH\n' "$(buscar 'Nubit10/TurneTiFrontend')" "$(buscar 'Nubit10/TurneTixBackend')" > /root/turnetix.rutas
cat /root/turnetix.rutas
```

`FRONT` y `BACK` deben traer cada uno su carpeta. Si alguna sale vacía, escríbala con
`nano /root/turnetix.rutas`.

**Si cierra la ventana, al volver corra primero:** `source /root/turnetix.rutas`

## 2. Revisar puertos y memoria

```bash
ss -ltnp | grep -E ':(3010|3100) ' && echo "OCUPADO: no siga" || echo "Puertos libres"
free -h; df -h /; pm2 ls
```

Debe decir `Puertos libres`. Hacen falta unos 2 GB de memoria en `available` y 6 GB de disco: compilar
sin memoria puede tumbar a los otros sistemas.

## 3. Instalar lo que falte

Cada línea instala solo si no está, y no reinicia nada de lo que ya corre:

```bash
export NEEDRESTART_MODE=l
apt-get update
apt-get install -y --no-upgrade git curl xz-utils openssl nano ffmpeg
command -v certbot >/dev/null || apt-get install -y certbot
pg_lsclusters -h 2>/dev/null | grep -q online || apt-get install -y postgresql
pg_lsclusters
```

La última línea debe mostrar un PostgreSQL `online`.

Node 24 en su propia carpeta. Los otros sistemas siguen con el suyo:

```bash
mkdir -p /opt/node24 /tmp/node24 && cd /tmp/node24
curl -fsSLO https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt
ARCHIVO=$(grep -oE 'node-v24[0-9.]+-linux-x64\.tar\.xz' SHASUMS256.txt | head -n 1)
curl -fsSLO "https://nodejs.org/dist/latest-v24.x/$ARCHIVO"
grep " $ARCHIVO\$" SHASUMS256.txt | sha256sum -c && tar -xJf "$ARCHIVO" -C /opt/node24 --strip-components=1
/opt/node24/bin/node -v
```

Debe decir `v24` y algo más.

Memoria de respaldo, solo si no hay:

```bash
swapon --show | grep -q . || { fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab; }
```

## 4. Traer la última versión

```bash
source /root/turnetix.rutas
git -C "$BACK" pull --ff-only
git -C "$FRONT" pull --ff-only
ls "$BACK/deploy/pm2.config.cjs" "$FRONT/deploy/pm2.config.cjs"
```

Deben salir los dos archivos, sin error.

## 5. Crear la base de datos

**Una sola vez.** Crea una base nueva llamada `turnetix`, con su propio usuario. No toca las que haya.

```bash
source /root/turnetix.rutas
cd /tmp
CLAVE_DB=$(openssl rand -hex 24)
PUERTO_DB=$(sudo -u postgres psql -Atc 'show port')
sudo -u postgres psql -c "CREATE ROLE turnetix LOGIN PASSWORD '$CLAVE_DB'"
sudo -u postgres createdb -O turnetix -T template0 -E UTF8 --locale=C.UTF-8 --locale-provider=icu --icu-locale=es-CO turnetix
PGPASSWORD=$CLAVE_DB psql -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$PUERTO_DB" -U turnetix -d turnetix -f "$BACK/scripts/sql/esquema-inicial.sql"
PGPASSWORD=$CLAVE_DB psql -h 127.0.0.1 -p "$PUERTO_DB" -U turnetix -d turnetix -Atc "select count(*) || ' tablas' from information_schema.tables where table_schema = 'public'"
```

Debe decir `47 tablas`, sin ningún `ERROR`. Si sale un error, pare ahí.

## 6. Las variables de entorno

**En la misma ventana del paso 5**, porque usa la clave de la base. Si un archivo ya existe, no lo toca.

Backend:

```bash
[ -e "$BACK/.env" ] && echo "YA EXISTE $BACK/.env: no se toco" || cat > "$BACK/.env" <<FIN
STAGE=prod
PORT=3010
HOST=127.0.0.1
TRUST_PROXY=1
CORS_ORIGINS=https://demo.cliqcut.com

DB_HOST=127.0.0.1
DB_PORT=$PUERTO_DB
DB_NAME=turnetix
DB_USERNAME=turnetix
DB_PASSWORD=$CLAVE_DB
DB_POOL=10

JWT_SECRET=$(openssl rand -hex 32)
JWT_EXPIRES_IN=2h
SECRETS_KEY=$(openssl rand -hex 32)

SUPPORT_FILES_DIR=/srv/turnetix-archivos

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
FIN
```

Frontend:

```bash
[ -e "$FRONT/.env.local" ] && echo "YA EXISTE $FRONT/.env.local: no se toco" || cat > "$FRONT/.env.local" <<FIN
PORT=3100
TURNOS_API_URL=http://127.0.0.1:3010
NEXTAUTH_URL=https://demo.cliqcut.com
NEXT_PUBLIC_BASE_URL=https://demo.cliqcut.com
NEXTAUTH_SECRET=$(openssl rand -hex 32)
FIN
chmod 600 "$BACK/.env" "$FRONT/.env.local"
mkdir -p -m 700 /srv/turnetix-archivos
```

Si dice `YA EXISTE`, ese archivo no tiene la clave nueva de la base: ábralo con `nano` y ponga los
valores de arriba (`echo $CLAVE_DB` y `echo $PUERTO_DB` los muestran).

Las tres de Cloudinary las pone usted; sin ellas todo funciona, menos subir logo, fotos y videos:

```bash
nano "$BACK/.env"
```

**Guarde fuera de la VPS una copia de `SECRETS_KEY` y no la cambie nunca**: cifra los PIN de los médicos.

## 7. Compilar

El Backend y las voces (bajan unos 400 MB). `nice` deja la prioridad a los otros sistemas:

```bash
source /root/turnetix.rutas
cd "$BACK" && nice -n 19 npm ci --no-audit --no-fund && nice -n 19 npm run build && npm run voz:instalar && npm run voz:probar
```

El Frontend:

```bash
cd "$FRONT" && nice -n 19 npm ci --no-audit --no-fund && nice -n 19 npm run build
```

Los dos deben terminar sin `ERROR`.

## 8. Encender con PM2

```bash
pm2 start "$BACK/deploy/pm2.config.cjs"
pm2 start "$FRONT/deploy/pm2.config.cjs"
sleep 10; pm2 ls
curl -s -o /dev/null -w "Backend %{http_code}\n" http://127.0.0.1:3010/api/v1/integration/spec
curl -s -o /dev/null -w "Frontend %{http_code}\n" http://127.0.0.1:3100/auth/login
```

`turnetix-api` y `turnetix-web` deben estar `online`, y las dos respuestas ser `200`. Revise en la lista
que los otros sistemas también sigan `online`, y guarde para que arranquen solos con la VPS:

```bash
pm2 save
systemctl is-enabled pm2-root
```

Si el último no dice `enabled`, corra `pm2 startup` y después `pm2 save`.

## 9. Las credenciales del superadministrador

```bash
sed "s|^BACKEND=.*|BACKEND='$BACK'|" "$BACK/deploy/superadmin.sh" > /root/superadmin.sh
chmod 700 /root/superadmin.sh
nano /root/superadmin.sh
```

Cambie `USUARIO`, `CLAVE` y `NOMBRE`, guarde (Ctrl+O, Enter, Ctrl+X) y córralo:

```bash
bash /root/superadmin.sh
```

Para cambiarlas otro día, solo `nano /root/superadmin.sh` y `bash /root/superadmin.sh`.

## 10. nginx y HTTPS

```bash
bash "$FRONT/deploy/configurar-nginx.sh" "$BACK"
```

Crea **solo** el sitio `turnetix`, saca el certificado de `demo.cliqcut.com` y comprueba que el Frontend y
el Backend se comuniquen. Si nginx no acepta algo, lo deja como estaba. Deben salir seis líneas que digan
`bien`.

Al final, que todo siga en pie:

```bash
for d in demo.cliqcut.com/auth/login cliqcut.com turnossanrafael.com; do curl -s -o /dev/null -w "$d %{http_code}\n" "https://$d"; done
```

Se entra en **https://demo.cliqcut.com/auth/login**.

## 11. Copia de seguridad cada noche

```bash
echo "0 2 * * * root bash $BACK/deploy/respaldar.sh >> /var/log/turnetix-respaldo.log 2>&1" > /etc/cron.d/turnetix
bash "$BACK/deploy/respaldar.sh"
```

## Actualizar a una versión nueva

```bash
source /root/turnetix.rutas
bash "$BACK/deploy/actualizar.sh"
bash "$FRONT/deploy/actualizar.sh"
```

Si la versión trae cambios en la base, se le dicen al primero sus archivos de `scripts/sql`, en orden:
`bash "$BACK/deploy/actualizar.sh" spec67-ejemplo.sql`.

## Si algo falla

| Se ve | Qué mirar |
| --- | --- |
| `turnetix-api` en `errored` | `pm2 logs turnetix-api --lines 50 --nostream` |
| `turnetix-web` en `errored` | `pm2 logs turnetix-web --lines 50 --nostream` |
| 502 al abrir el dominio | `pm2 ls`: el Frontend está apagado |
| «Sin conexión con el servidor» | El Backend está apagado, o `TURNOS_API_URL` está mal |
| Se cambió un `.env` | `pm2 restart turnetix-api` o `pm2 restart turnetix-web` |
| nginx da error | `nginx -t` |

Quitar Turnetix de nginx sin tocar lo demás: `rm /etc/nginx/sites-enabled/turnetix && systemctl reload nginx`.

Llevar los datos de su PC, volver a una copia y los límites: [despliegue.md](despliegue.md).
