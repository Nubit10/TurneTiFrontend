#!/usr/bin/env bash
# Publica una APK nueva de Turnetix TV en la VPS. Como root:
#   bash deploy/publicar-apk.sh <archivo.apk> <versionCode> <version> <.env del Backend> <servicio del Backend>
# Por ejemplo:
#   bash deploy/publicar-apk.sh /tmp/turnos-tv-107-firmada.apk 107 1.3.107 /srv/backend/.env backend
#
#   - la deja en https://DOMINIO/descargas/turnos-tv.apk (direccion fija: el
#     codigo de Downloader no cambia);
#   - anota la version en el .env del BACKEND y lo reinicia. Es el Backend, y no
#     este Frontend, quien responde `/api/screens/app-version`, lo que cada
#     televisor pregunta al arrancar;
#   - comprueba que el sistema ya anuncie esa version.
#
# La ruta del .env y el servicio del Backend no tienen valor de fabrica a
# proposito: escribir en el sitio equivocado no da ningun error, y los
# televisores se quedarian sin enterarse de la version nueva.
#
# El versionCode sale en el resumen de la ejecucion de GitHub Actions que la
# compilo y en el nombre del archivo.
set -euo pipefail

APK=${1:-}
CODIGO=${2:-}
VERSION=${3:-}
ENTORNO_BACKEND=${4:-}
SERVICIO_BACKEND=${5:-}
# El del Frontend: de aqui solo se lee el dominio publico.
ENTORNO_FRONTEND="$(dirname "$(readlink -f "$0")")/../.env.local"
DESTINO=/srv/turnetix-descargas/turnos-tv.apk

[ "$(id -u)" -eq 0 ] || { echo "Ejecute como root (o con sudo)."; exit 1; }
[ -f "$APK" ] && [[ "$CODIGO" =~ ^[0-9]+$ ]] && [[ "$VERSION" =~ ^[0-9A-Za-z.+-]+$ ]] \
  && [ -n "$ENTORNO_BACKEND" ] && [[ "$SERVICIO_BACKEND" =~ ^[A-Za-z0-9@._-]+$ ]] || {
  echo "Uso: $0 <archivo.apk> <versionCode> <version> <.env del Backend> <servicio del Backend>"
  echo "Ej.: $0 /tmp/turnos-tv-107-firmada.apk 107 1.3.107 /srv/backend/.env backend"
  exit 1
}
[ -f "$ENTORNO_BACKEND" ] || { echo "No existe el .env del Backend: $ENTORNO_BACKEND"; exit 1; }
if [ "$(readlink -f "$ENTORNO_BACKEND")" = "$(readlink -f "$ENTORNO_FRONTEND")" ]; then
  echo "$ENTORNO_BACKEND es el del Frontend. La version la responde el Backend: indique el suyo."
  exit 1
fi
# Una APK es un zip: los dos primeros bytes son "PK".
[ "$(head -c 2 "$APK")" = "PK" ] || { echo "$APK no parece una APK."; exit 1; }

DOMINIO=$(sed -n "s|^NEXTAUTH_URL=[\"']\{0,1\}https://\([A-Za-z0-9.:-]*\).*|\1|p" "$ENTORNO_FRONTEND" | tail -n 1)
[ -n "$DOMINIO" ] || { echo "Falta NEXTAUTH_URL=https://SU-DOMINIO en $ENTORNO_FRONTEND: sin el no se sabe en que direccion queda la APK."; exit 1; }

# Android no instala una version menor encima de una mayor: publicarla dejaria a
# los televisores con un aviso de "version nueva" que no se puede instalar.
ACTUAL=$(sed -n "s|^SCREEN_APK_VERSION_CODE=[\"']\{0,1\}\([0-9][0-9]*\).*|\1|p" "$ENTORNO_BACKEND" | tail -n 1)
if [ -n "$ACTUAL" ] && [ "$CODIGO" -lt "$ACTUAL" ]; then
  echo "El versionCode $CODIGO es menor que el publicado ($ACTUAL): no se publica."
  exit 1
fi

# Se copia al lado y se renombra: quien este descargando nunca recibe un archivo a medias.
install -d -m 755 "$(dirname "$DESTINO")"
install -m 644 "$APK" "$DESTINO.nuevo"
mv "$DESTINO.nuevo" "$DESTINO"

poner() {
  local clave=$1 valor=$2
  if grep -q "^$clave=" "$ENTORNO_BACKEND"; then
    sed -i --follow-symlinks "s|^$clave=.*|$clave=$valor|" "$ENTORNO_BACKEND"
  else
    # Sin salto de linea al final, lo nuevo quedaria pegado al ultimo valor.
    [ -z "$(tail -c 1 "$ENTORNO_BACKEND")" ] || echo >> "$ENTORNO_BACKEND"
    echo "$clave=$valor" >> "$ENTORNO_BACKEND"
  fi
}
poner SCREEN_APK_VERSION_CODE "$CODIGO"
poner SCREEN_APK_VERSION "\"$VERSION\""
poner SCREEN_APK_URL "\"https://$DOMINIO/descargas/turnos-tv.apk\""

# Con systemd se reinicia aqui; con PM2 (u otro), se avisa de que falta.
if systemctl cat "$SERVICIO_BACKEND" >/dev/null 2>&1; then
  systemctl restart "$SERVICIO_BACKEND"
else
  echo "La APK quedo en https://$DOMINIO/descargas/turnos-tv.apk y la version, anotada en $ENTORNO_BACKEND."
  echo "AVISO: $SERVICIO_BACKEND no es un servicio de systemd. Reinicie el Backend para que anuncie la version (por ejemplo: pm2 restart $SERVICIO_BACKEND)."
  exit 0
fi

# Se pregunta lo mismo que pregunta el televisor, por la misma direccion.
VERSION_PUBLICA="https://$DOMINIO/api/screens/app-version"
version_anunciada() {
  curl -fsS --max-time 5 "$VERSION_PUBLICA" 2>/dev/null | sed -n 's|.*"versionCode"[[:space:]]*:[[:space:]]*\([0-9][0-9]*\).*|\1|p' || true
}
for _ in $(seq 1 15); do
  if [ "$(version_anunciada)" = "$CODIGO" ]; then
    echo "Publicada la version $VERSION (versionCode $CODIGO) en https://$DOMINIO/descargas/turnos-tv.apk"
    exit 0
  fi
  sleep 2
done
echo "La APK quedo publicada, pero $VERSION_PUBLICA todavia no anuncia el versionCode $CODIGO: los televisores no se van a enterar."
echo "Revise que el servicio $SERVICIO_BACKEND lea $ENTORNO_BACKEND (journalctl -u $SERVICIO_BACKEND -n 50)."
exit 1
