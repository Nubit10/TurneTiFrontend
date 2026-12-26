# Turnetix en demo.cliqcut.com

Para la VPS donde ya vive CliqCut (nginx y PM2). Turnetix queda al lado, con sus propios puertos, su
propio Node y su propia base; **a CliqCut no se le cambia nada**. Para una VPS vacía:
[despliegue.md](despliegue.md).

```
demo.cliqcut.com ── nginx ──► Frontend 127.0.0.1:3100 ──► API 127.0.0.1:3010 ──► PostgreSQL
```

Todo se corre como `root`, en orden y **en la misma ventana**. Cada bloque se copia completo.

## 1. Mirar antes de instalar

```bash
free -h; df -h /; node -v; ss -ltnp | grep -E ':(3010|3100|5432) '
```

- Hacen falta unos 2 GB de memoria libre (columna `available`) y 6 GB de disco.
- Si sale una línea con `:3010` o `:3100`, ese puerto está ocupado: use otro número en el paso 4.
- Si sale `:5432`, ya hay un PostgreSQL. Si es de Docker, pregunte antes de seguir.

## 2. Programas

No corra `apt-get upgrade`: podría reiniciar cosas de CliqCut.

```bash
apt-get update
apt-get install -y git ffmpeg postgresql openssl nano curl xz-utils
command -v certbot || apt-get install -y certbot
```

Node 24, aparte del que usa CliqCut:

```bash
mkdir -p /opt/node24 /tmp/node24 && cd /tmp/node24
curl -fsSLO https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt
ARCHIVO=$(grep -oE 'node-v24[0-9.]+-linux-x64\.tar\.xz' SHASUMS256.txt | head -n 1)
curl -fsSLO "https://nodejs.org/dist/latest-v24.x/$ARCHIVO"
grep " $ARCHIVO\$" SHASUMS256.txt | sha256sum -c && tar -xJf "$ARCHIVO" -C /opt/node24 --strip-components=1
/opt/node24/bin/node -v
```

Debe terminar en `OK` (o `La suma coincide`) y luego decir `v24`.

Memoria de respaldo, solo si no hay:

```bash
swapon --show | grep -q . || { fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab; }
```

El usuario y las carpetas de Turnetix:

```bash
id turnos >/dev/null 2>&1 || adduser --disabled-password --gecos "" turnos
install -d -o turnos -g turnos /srv/turnos /srv/turnos-api /srv/turnos-descargas
install -d -o turnos -g turnos -m 700 /srv/turnos-archivos
```

## 3. Bajar los dos proyectos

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

En GitHub, en cada repositorio: Settings → Deploy keys → Add deploy key, **sin** «Allow write access».
La línea de BACKEND va en `TurneTixBackend` y la de FRONTEND en `TurneTiFrontend`. Después (si pregunta
por `github.com`, responda `yes`):

```bash
cd /tmp
sudo -H -u turnos git clone git@github-backend:Nubit10/TurneTixBackend.git /srv/turnos-api
sudo -H -u turnos git clone git@github-frontend:Nubit10/TurneTiFrontend.git /srv/turnos
```

## 4. La base y las variables

**Solo la primera vez**: crea claves nuevas. La base:

```bash
CLAVE_DB=$(openssl rand -hex 24)
cd /tmp
sudo -u postgres psql -c "CREATE ROLE turnetix LOGIN PASSWORD '$CLAVE_DB'"
sudo -u postgres createdb -O turnetix -T template0 -E UTF8 --locale=C.UTF-8 --locale-provider=icu --icu-locale=es-CO turnetix
PGPASSWORD=$CLAVE_DB psql -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -U turnetix -d turnetix -f /srv/turnos-api/scripts/sql/esquema-inicial.sql
```

El `.env` del Backend:

```bash
cat > /srv/turnos-api/.env <<FIN
STAGE=prod
PORT=3010
HOST=127.0.0.1
TRUST_PROXY=1
CORS_ORIGINS=https://demo.cliqcut.com

DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=turnetix
DB_USERNAME=turnetix
DB_PASSWORD=$CLAVE_DB

JWT_SECRET=$(openssl rand -hex 32)
JWT_EXPIRES_IN=2h
SECRETS_KEY=$(openssl rand -hex 32)

SUPPORT_FILES_DIR=/srv/turnos-archivos

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
FIN
```

El `.env.local` del Frontend:

```bash
cat > /srv/turnos/.env.local <<FIN
PORT=3100
TURNOS_API_URL=http://127.0.0.1:3010
NEXTAUTH_URL=https://demo.cliqcut.com
NEXT_PUBLIC_BASE_URL=https://demo.cliqcut.com
NEXTAUTH_SECRET=$(openssl rand -hex 32)
FIN
chown turnos:turnos /srv/turnos-api/.env /srv/turnos/.env.local
chmod 600 /srv/turnos-api/.env /srv/turnos/.env.local
```

### Qué es cada variable

| Backend (`/srv/turnos-api/.env`) | Valor |
| --- | --- |
| `STAGE` | `prod` |
| `PORT` | `3010`. Si cambia, cambia también `TURNOS_API_URL` |
| `HOST` | `127.0.0.1`: solo se entra por nginx |
| `TRUST_PROXY` | `1`: para ver la IP de cada quien |
| `CORS_ORIGINS` | `https://demo.cliqcut.com` |
| `DB_*` | La base del primer bloque |
| `JWT_SECRET` | Al azar, 32 letras o más |
| `SECRETS_KEY` | Al azar. **Guarde una copia y no la cambie nunca**: cifra los PIN y las llaves |
| `SUPPORT_FILES_DIR` | `/srv/turnos-archivos` |
| `CLOUDINARY_*` | **Las pone usted.** Sin ellas no se suben logo, fotos ni videos |
| `SEED_SUPER_ADMIN_*` | No se ponen: las credenciales van en el script del paso 6 |

| Frontend (`/srv/turnos/.env.local`) | Valor |
| --- | --- |
| `PORT` | `3100`: el 3000 es el de fábrica de CliqCut |
| `TURNOS_API_URL` | `http://127.0.0.1:3010`: así encuentra al Backend |
| `NEXTAUTH_URL` | `https://demo.cliqcut.com`, sin nada después |
| `NEXT_PUBLIC_BASE_URL` | La misma. Si cambia, hay que compilar otra vez |
| `NEXTAUTH_SECRET` | Al azar. **No use el de CliqCut** |

Cloudinary (se guarda con Ctrl+O, Enter y Ctrl+X):

```bash
nano /srv/turnos-api/.env
```

## 5. Compilar, las voces y encender

Tarda varios minutos; las voces bajan unos 400 MB.

```bash
sudo -H -u turnos bash -c 'export PATH=/opt/node24/bin:$PATH; cd /srv/turnos-api && npm ci --no-audit --no-fund && npm run build && npm run voz:instalar && npm run voz:probar'
```

```bash
sudo -H -u turnos bash -c 'export PATH=/opt/node24/bin:$PATH; cd /srv/turnos && npm ci --no-audit --no-fund && npm run build'
```

```bash
install -m 644 /srv/turnos-api/deploy/turnos-api.service /srv/turnos/deploy/turnos.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now turnos-api turnos
sleep 10; systemctl is-active turnos-api turnos
```

Debe decir `active` dos veces.

## 6. Las credenciales del superadministrador

Se copia el script fuera del código, para que la contraseña nunca llegue a GitHub:

```bash
cp /srv/turnos-api/deploy/superadmin.sh /root/superadmin.sh && chmod 700 /root/superadmin.sh
nano /root/superadmin.sh
```

Cambie `USUARIO`, `CLAVE` y `NOMBRE`, guarde y córralo:

```bash
bash /root/superadmin.sh
```

Para cambiarlas otro día, se repiten el `nano` y el `bash`. Cada vez quedan las que diga el archivo y se
cierran las sesiones abiertas con las anteriores. Clientes, pagos y tickets no se tocan.

## 7. nginx y el HTTPS

```bash
bash /srv/turnos/deploy/configurar-nginx.sh
```

Toma el dominio y los puertos de los `.env`, saca el certificado de `demo.cliqcut.com`, crea su sitio y
comprueba que el Frontend y el Backend se comuniquen. No toca los sitios de CliqCut; si nginx no acepta
algo, lo deja como estaba. Al final deben salir seis líneas que digan `bien`.

Se entra en **https://demo.cliqcut.com/auth/login**. Compruebe también que `https://cliqcut.com` abra igual
que siempre.

## 8. Copias de seguridad

```bash
echo '0 2 * * * root bash /srv/turnos-api/deploy/respaldar.sh >> /var/log/turnetix-respaldo.log 2>&1' > /etc/cron.d/turnetix
bash /srv/turnos-api/deploy/respaldar.sh
```

## Actualizar después

```bash
bash /srv/turnos-api/deploy/actualizar.sh
bash /srv/turnos/deploy/actualizar.sh
```

## Si algo falla

```bash
journalctl -u turnos-api -n 50 --no-pager
journalctl -u turnos -n 50 --no-pager
nginx -t
```

Otros casos, volver a una copia y llevar los datos de su PC: [despliegue.md](despliegue.md).
