# Turnetix en producción

**Instalar, encender y actualizar: [vps-demo-cliqcut.md](vps-demo-cliqcut.md)**, con un solo comando.
Para otro dominio: `DOMINIO=su-dominio.com bash deploy/instalar.sh`. Aquí está lo que explica esa
instalación y lo que se hace de vez en cuando. Los televisores: [app-televisor.md](app-televisor.md).

```
internet ── nginx (443, HTTPS) ──► Frontend 127.0.0.1:3100 ──► API 127.0.0.1:3010 ──► PostgreSQL
                              └──► /api/v1/integration/* directo a la API
```

Solo nginx se ve desde afuera. Si algo entra a la API o al Frontend sin pasar por él, los límites por IP no
sirven. En los comandos, `$FRONT` y `$BACK` son las carpetas:

```bash
BACK=/home/Turnetix/TurneTixBackend FRONT=/home/Turnetix/TurneTiFrontend
```

**HSTS, al final.** Cuando todos entren bien por HTTPS, incluidos los televisores, agregue `TURNOS_HSTS=1` a
`$FRONT/.env.local` y corra `bash "$FRONT/deploy/actualizar.sh"`. No se puede deshacer desde el servidor.

## Llevar la base de su PC

Lleva **todo**: clientes, usuarios, contraseñas y datos de prueba. Para empezar limpio, no haga esto.

1. En su PC, en PowerShell (sin `>`, que en PowerShell daña el archivo):

   ```powershell
   docker exec DigiTurnoDB pg_dump -U postgres -Fc -f /tmp/turnetix.dump digiturno
   docker cp DigiTurnoDB:/tmp/turnetix.dump .
   scp turnetix.dump root@IP-DE-LA-VPS:/tmp/
   ```

2. En la VPS, ya instalada, reemplaza lo que haya en la base:

   ```bash
   BACK=/home/Turnetix/TurneTixBackend
   pm2 stop turnetix-api
   PGPASSWORD=$(sed -n 's/^DB_PASSWORD=//p' "$BACK/.env") pg_restore --clean --if-exists --no-owner --no-privileges --exit-on-error -h 127.0.0.1 -p "$(sed -n 's/^DB_PORT=//p' "$BACK/.env")" -U turnetix -d turnetix /tmp/turnetix.dump
   rm /tmp/turnetix.dump
   ```

3. En `$BACK/.env`, `SECRETS_KEY` debe ser la **misma** del `.env` de su PC (si allá está vacía, su
   `JWT_SECRET`). Con otra, los PIN de los médicos y las llaves de las integraciones dejan de servir.
4. Encienda con `pm2 restart turnetix-api`. No se crea otro super administrador: sigue el de su PC, con su contraseña. Cambie las contraseñas de
   prueba antes de abrirlo al público.

## Volver a una copia

Reemplaza todo lo que hay por lo de esa copia. Hágalo solo si está seguro de cuál es:

```bash
ls -lh /var/backups/turnetix
BACK=/home/Turnetix/TurneTixBackend
pm2 stop turnetix-api
bash "$BACK/deploy/respaldar.sh"
clave=$(sed -n 's/^DB_PASSWORD=//p' "$BACK/.env")
puerto=$(sed -n 's/^DB_PORT=//p' "$BACK/.env")
PGPASSWORD=$clave pg_restore --clean --if-exists --no-owner --exit-on-error -h 127.0.0.1 -p "$puerto" -U turnetix -d turnetix /var/backups/turnetix/base-FECHA.dump
pm2 restart turnetix-api
```

La copia debe ser de la misma versión del código. Pruébelo una vez, antes de necesitarlo.

## La IP del cliente

De la IP salen los frenos y el registro de seguridad. La escribe nginx con
`proxy_set_header X-Forwarded-For $remote_addr;`, que **reemplaza** lo que mande el
cliente. `$proxy_add_x_forwarded_for`, el de casi todos los tutoriales, deja falsificarla.

Con un CDN delante (Cloudflare), `$remote_addr` es la del CDN: hay que configurar
`set_real_ip_from` con sus rangos y `real_ip_header CF-Connecting-IP`. Sin CDN, no se pone.

En nginx, una `location` con un solo `proxy_set_header` pierde todos los de arriba: por
eso van juntos en `turnetix-proxy.conf` y cada `location` lo incluye.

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

Los números de tamaño están en `lib/seguridad/tamano-de-la-peticion.ts` y en `turnetix.conf`:
se cambian juntos.
