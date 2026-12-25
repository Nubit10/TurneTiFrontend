# Poner Turnetix en una VPS

Lo que protege al sistema en internet. Las voces van aparte
(`docs/VOZ-VPS.md` del Backend) y los televisores en
[app-televisor.md](app-televisor.md). La guía del monolito viejo está en
[backend/despliegue-monolito.md](backend/despliegue-monolito.md) y ya no manda.

## Cómo queda

```
internet ── nginx (443, HTTPS) ──► Frontend 127.0.0.1:3000 ──► API 127.0.0.1:3010 ──► PostgreSQL
                              └──► /api/v1/integration/* directo a la API
```

Solo nginx se ve desde afuera. Si algo entra al 3000, al 3010 o al 5432 sin pasar por
él, los límites por IP no sirven.

## Antes de abrirlo al público

1. **Firewall.** Solo 22, 80 y 443:

   ```bash
   sudo ufw default deny incoming
   sudo ufw allow OpenSSH
   sudo ufw allow 80,443/tcp
   sudo ufw enable
   ```

   Docker se salta `ufw`: publique PostgreSQL como `127.0.0.1:5432:5432`, nunca `5432:5432`.

2. **nginx.** Copie `deploy/nginx/turnos-proxy.conf` a `/etc/nginx/snippets/` y
   `deploy/nginx/turnos.conf` a `/etc/nginx/sites-available/turnos`, cambie
   `DOMINIO-DEL-SISTEMA`, saque el certificado con `certbot` y pruebe con `sudo nginx -t`.

3. **`.env` del Backend.**

   | Variable | Valor | Si falta |
   | --- | --- | --- |
   | `STAGE` | `prod` | Se publica la documentación interna y la base se cambia sola |
   | `TRUST_PROXY` | `1` | Todos los hospitales comparten los frenos: los intentos fallidos de uno dejan por fuera a los demás |
   | `JWT_SECRET` | 32 letras o más, al azar | La API no arranca |
   | `SECRETS_KEY` | 32 letras o más, al azar | No se pueden guardar llaves de integraciones |
   | `CORS_ORIGINS` | `https://DOMINIO` | Con `*`, cualquier página puede llamar a la API |
   | `HOST` | vacío | En `prod`, vacío es 127.0.0.1 |
   | `DB_SSL` | vacío si la base está en la misma VPS | |
   | `SUPPORT_FILES_DIR` | una carpeta fuera del código | Se borran al actualizar |

   La API lo revisa al arrancar y escribe en su registro lo que falte.

4. **`.env` del Frontend.** `TURNOS_API_URL=http://127.0.0.1:3010`, `NEXTAUTH_URL=https://DOMINIO`
   y un `NEXTAUTH_SECRET` propio.

5. **HSTS, al final.** Cuando todos entren bien por HTTPS, incluidos los televisores:
   `TURNOS_HSTS=1` y volver a compilar. No se puede deshacer desde el servidor.

6. **Copias de la base**, cada noche y fuera de la VPS. Pruebe a restaurar una.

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

## Comprobar que quedó bien

```bash
curl -I https://DOMINIO/                      # sin versión de nginx ni X-Powered-By
curl -s -o /dev/null -w "%{http_code}\n" https://DOMINIO/api/docs    # 404
curl -s https://DOMINIO/api/v1/integration/spec | head -c 200         # baseUrl con el dominio
```

Desde otro equipo, el 3000, el 3010 y el 5432 no deben contestar. En `Seguridad` del
panel, un ingreso debe salir con la IP del hospital y no con 127.0.0.1.
