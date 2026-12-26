#!/usr/bin/env bash
# Pone a Turnetix en nginx, con su certificado HTTPS. Como root:
#   bash deploy/configurar-nginx.sh /carpeta/del/Backend
#
# El dominio y los puertos salen de los .env, para no escribirlos dos veces:
# NEXTAUTH_URL y PORT del .env.local del Frontend, y PORT del .env del Backend.
#
# Solo escribe dos archivos, los dos de Turnetix: sites-available/turnetix y
# snippets/turnetix-proxy.conf. No toca los demas sitios de la VPS. Se puede repetir,
# y si nginx no acepta la configuracion nueva, deja la que habia.
set -euo pipefail

FRONTEND=$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)
ENTORNO="$FRONTEND/.env.local"
ENTORNO_API="${1:-}/.env"
SITIO=/etc/nginx/sites-available/turnetix
ACTIVO=/etc/nginx/sites-enabled/turnetix
FRAGMENTO=/etc/nginx/snippets/turnetix-proxy.conf
WEB=/var/www/html

fallar() { echo "$*"; exit 1; }
[ "$(id -u)" -eq 0 ] || fallar "Ejecute como root (o con sudo)."
command -v nginx >/dev/null || fallar "Falta nginx: apt-get install -y nginx"
command -v certbot >/dev/null || fallar "Falta certbot: apt-get install -y certbot"
[ -f "$ENTORNO" ] || fallar "No existe $ENTORNO"
[ -f "$ENTORNO_API" ] || fallar "No existe $ENTORNO_API. Uso: bash $0 /carpeta/del/Backend"

valor() { sed -n "s/^$2=//p" "$1" | tail -n 1 | tr -d "\"'\r "; }

DOMINIO=$(valor "$ENTORNO" NEXTAUTH_URL)
[[ "$DOMINIO" =~ ^https://[A-Za-z0-9.-]+$ ]] || fallar "NEXTAUTH_URL debe ser https://SU-DOMINIO, sin nada despues, en $ENTORNO"
DOMINIO=${DOMINIO#https://}
PUERTO=$(valor "$ENTORNO" PORT); PUERTO=${PUERTO:-falta}
PUERTO_API=$(valor "$ENTORNO_API" PORT); PUERTO_API=${PUERTO_API:-falta}
[[ "$PUERTO" =~ ^[0-9]+$ && "$PUERTO_API" =~ ^[0-9]+$ ]] || fallar "PORT debe ser un numero en los dos .env"
[ "$PUERTO" != "$PUERTO_API" ] || fallar "El Frontend y la API no pueden usar el mismo puerto ($PUERTO)."

# Otro archivo con el mismo dominio dejaria a nginx eligiendo uno en silencio.
OTRO=$(grep -RlE "^[[:space:]]*server_name[^;#]*[[:space:]]${DOMINIO//./\\.}[[:space:];]" /etc/nginx/sites-enabled /etc/nginx/conf.d 2>/dev/null | grep -vx "$ACTIVO" || true)
[ -z "$OTRO" ] || fallar "$DOMINIO ya esta en otro archivo de nginx. Quitelo de ahi primero: $OTRO"

nginx -t 2>/dev/null || fallar "nginx ya tenia un error antes de empezar. Revise: nginx -t"

ANTES=$(mktemp -d)
trap 'rm -rf "$ANTES"' EXIT
[ ! -f "$SITIO" ] || cp "$SITIO" "$ANTES/sitio"
[ ! -f "$FRAGMENTO" ] || cp "$FRAGMENTO" "$ANTES/fragmento"

activar() {
  ln -sfn "$SITIO" "$ACTIVO"
  if nginx -t; then
    systemctl reload nginx
    return
  fi
  if [ -f "$ANTES/sitio" ]; then cp "$ANTES/sitio" "$SITIO"; else rm -f "$SITIO" "$ACTIVO"; fi
  if [ -f "$ANTES/fragmento" ]; then cp "$ANTES/fragmento" "$FRAGMENTO"; fi
  fallar "nginx no acepto la configuracion (el motivo esta arriba). Quedo como estaba."
}

if [ ! -f "/etc/letsencrypt/live/$DOMINIO/fullchain.pem" ]; then
  echo "==> Certificado para $DOMINIO"
  mkdir -p "$WEB"
  cat > "$SITIO" <<FIN
server {
    listen 80;
    server_name $DOMINIO;
    location ^~ /.well-known/acme-challenge/ { root $WEB; }
    location / { return 404; }
}
FIN
  activar
  certbot certonly --webroot -w "$WEB" -d "$DOMINIO" --deploy-hook "systemctl reload nginx"
  # Desde aqui, volver atras es volver a este sitio, no a uno sin el dominio.
  cp "$SITIO" "$ANTES/sitio"
fi

echo "==> nginx: $DOMINIO -> Frontend $PUERTO, API $PUERTO_API"
install -m 644 "$FRONTEND/deploy/nginx/turnetix-proxy.conf" "$FRAGMENTO"
sed -e "s/DOMINIO-DEL-SISTEMA/$DOMINIO/g" \
    -e "s/127\.0\.0\.1:3000;/127.0.0.1:$PUERTO;/" \
    -e "s/127\.0\.0\.1:3010;/127.0.0.1:$PUERTO_API;/" \
    "$FRONTEND/deploy/nginx/turnetix.conf" > "$SITIO"
activar

echo "==> Comprobacion"
BIEN=1
probar() {
  local codigo
  # nginx tarda un momento en tomar la configuracion nueva.
  for _ in 1 2 3 4 5; do
    codigo=$(curl -s -o /dev/null --max-time 15 -w '%{http_code}' "$2" || true)
    [ "$codigo" != "$3" ] || break
    sleep 2
  done
  if [ "$codigo" = "$3" ]; then echo "  bien   $1"; else echo "  FALLA  $1: respondio $codigo y se esperaba $3"; BIEN=0; fi
}
probar "API encendida"                 "http://127.0.0.1:$PUERTO_API/api/v1/integration/spec" 200
probar "Frontend encendido"            "http://127.0.0.1:$PUERTO/auth/login" 200
probar "Pagina por el dominio"         "https://$DOMINIO/auth/login" 200
probar "El Frontend llega a la API"    "https://$DOMINIO/api/screens/app-version" 200
probar "Integraciones directo a la API" "https://$DOMINIO/api/v1/integration/spec" 200
probar "La descripcion interna no se publica"  "https://$DOMINIO/api/docs" 404
[ "$BIEN" = 1 ] && echo "Listo: https://$DOMINIO" || fallar "Revise: pm2 logs turnetix-web   y   pm2 logs turnetix-api"
