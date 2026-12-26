# Turnetix en demo.cliqcut.com

Instala Turnetix en la VPS donde ya funcionan otros sistemas, sin tocarlos:

| Sistema | Puerto | nginx | PM2 |
| --- | --- | --- | --- |
| Turnero de un solo cliente (`turnossanrafael.com`) | 3000 | `turnos` | `turnos` |
| Grafana | 3001 | `grafana` | — |
| CliqCut | 3002 | `cliqcut-web` | el suyo |
| **Turnetix, Frontend** | **3100** | **`turnetix`** | **`turnetix-web`** |
| **Turnetix, Backend** | **3010** | (el mismo) | **`turnetix-api`** |

Todo se corre como `root`. **Nunca use `pm2 restart all`, `pm2 delete all`, `pm2 kill` ni
`apt-get upgrade`**: afectan a los otros sistemas.

## Instalar

Con los dos repositorios bajados uno al lado del otro (`/home/Turnetix/TurneTixBackend` y
`/home/Turnetix/TurneTiFrontend`) y `demo.cliqcut.com` apuntando a la IP de la VPS:

```bash
cd /home/Turnetix/TurneTixBackend
git pull
bash deploy/instalar.sh
```

Pregunta el usuario y la contraseña del superadministrador, y hace lo demás: programas que falten,
variables de entorno, base de datos `turnetix`, voces, compilación, PM2, nginx, HTTPS y la copia de
cada noche. Termina con **TODO LISTO**. Si algo falla, dice qué; se corrige y se corre otra vez: no
borra ni repite lo que ya quedó.

Después:

- **Logos, fotos y videos:** ponga las tres `CLOUDINARY_…` con `nano /home/Turnetix/TurneTixBackend/.env` y
  corra `pm2 restart turnetix-api`.
- **Guarde fuera de la VPS una copia de `SECRETS_KEY`** (está en ese `.env`) y no la cambie nunca: cifra los
  PIN de los médicos.
- **Cambiar el superadministrador:** `nano /root/superadmin.sh` y `bash /root/superadmin.sh`.

## Actualizar a una versión nueva

```bash
bash /home/Turnetix/TurneTixBackend/deploy/actualizar.sh
bash /home/Turnetix/TurneTiFrontend/deploy/actualizar.sh
```

Si la versión trae cambios en la base, se le dicen al primero sus archivos de `scripts/sql`, en orden:
`bash /home/Turnetix/TurneTixBackend/deploy/actualizar.sh spec67-ejemplo.sql`.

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
