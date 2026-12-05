#!/usr/bin/env bash
# Publica una APK nueva de Turnos TV en la VPS. Como root:
#   bash /srv/turnos/deploy/publicar-apk.sh /tmp/turnos-tv-7-firmada.apk 7 1.0.7
#
#   - la deja en https://DOMINIO/descargas/turnos-tv.apk (direccion fija: el
#     codigo de Downloader no cambia);
#   - anota la version en el .env.local y reinicia, para que los televisores
#     vean "Hay una version nueva" la proxima vez que arranquen.
#
# El versionCode es el numero de la ejecucion de GitHub Actions que la compilo
# (sale en el resumen de esa ejecucion y en el nombre del archivo).
set -euo pipefail

APK=${1:-}
CODIGO=${2:-}
VERSION=${3:-}
ENTORNO=/srv/turnos/.env.local
DESTINO=/srv/turnos-descargas/turnos-tv.apk

[ "$(id -u)" -eq 0 ] || { echo "Ejecute como root (o con sudo)."; exit 1; }
[ -f "$APK" ] && [[ "$CODIGO" =~ ^[0-9]+$ ]] && [[ "$VERSION" =~ ^[0-9A-Za-z.+-]+$ ]] || {
  echo "Uso: $0 <archivo.apk> <versionCode> <version>   (ej. $0 /tmp/turnos-tv-7-firmada.apk 7 1.0.7)"
  exit 1
}
# Una APK es un zip: los dos primeros bytes son "PK".
[ "$(head -c 2 "$APK")" = "PK" ] || { echo "$APK no parece una APK."; exit 1; }

# Android no instala una version menor encima de una mayor: publicarla dejaria a
# los televisores con un aviso de "version nueva" que no se puede instalar.
ACTUAL=$(sed -n 's|^TURNOS_APK_VERSION_CODE="\{0,1\}\([0-9]*\)"\{0,1\}$|\1|p' "$ENTORNO" 2>/dev/null | tail -n 1)
if [ -n "$ACTUAL" ] && [ "$CODIGO" -lt "$ACTUAL" ]; then
  echo "El versionCode $CODIGO es menor que el publicado ($ACTUAL): no se publica."
  exit 1
fi

# Se copia al lado y se renombra: quien este descargando nunca recibe un archivo a medias.
install -m 644 "$APK" "$DESTINO.nuevo"
mv "$DESTINO.nuevo" "$DESTINO"

poner() {
  local clave=$1 valor=$2
  if grep -q "^$clave=" "$ENTORNO"; then
    sed -i "s|^$clave=.*|$clave=$valor|" "$ENTORNO"
  else
    echo "$clave=$valor" >> "$ENTORNO"
  fi
}
DOMINIO=$(sed -n 's|^NEXTAUTH_URL="\{0,1\}https://\([^"]*\)"\{0,1\}$|\1|p' "$ENTORNO")
poner TURNOS_APK_VERSION_CODE "$CODIGO"
poner TURNOS_APK_VERSION "\"$VERSION\""
poner TURNOS_APK_URL "\"https://$DOMINIO/descargas/turnos-tv.apk\""

# Con systemd se reinicia aqui; con PM2 (u otro), se avisa de que falta.
if systemctl list-unit-files turnos.service >/dev/null 2>&1 && systemctl is-enabled turnos >/dev/null 2>&1; then
  systemctl restart turnos
else
  echo "AVISO: reinicie la app para que tome la version (por ejemplo: pm2 restart <nombre>)."
fi
echo "Publicada la version $VERSION (versionCode $CODIGO) en https://$DOMINIO/descargas/turnos-tv.apk"
