#!/usr/bin/env bash
# Crea la llave de firma (keystore) de la app Turnos TV. Se hace UNA vez.
#
# Corre en Git Bash (Windows), Linux o Mac; solo necesita openssl, que Git Bash
# ya trae. No hace falta Java ni Android Studio.
#
#   bash android-pantalla/crear-keystore.sh            -> la deja en ~/turnos-tv-keystore
#   bash android-pantalla/crear-keystore.sh <carpeta>  -> la deja en esa carpeta
#
# !! GUARDE UNA COPIA DEL ARCHIVO .p12 Y DE SU CLAVE FUERA DE ESTE PC (una
# memoria USB, un gestor de contraseñas). Si se pierden, NINGUNA version nueva
# se podra instalar encima de la que ya tienen los televisores: habria que
# desinstalar la app en cada uno y volver a vincularlos con su PIN.
#
# NUNCA suba el .p12 ni su clave al repositorio: van como SECRETOS de GitHub.
set -euo pipefail

DESTINO="${1:-$HOME/turnos-tv-keystore}"
ALIAS="turnos-tv"
mkdir -p "$DESTINO"
cd "$DESTINO"

if [ -e turnos-tv.p12 ]; then
  echo "Ya existe $DESTINO/turnos-tv.p12. No se sobrescribe: es la llave con que se firman las actualizaciones."
  exit 1
fi

read -rsp "Clave para el keystore (minimo 12 caracteres, anotela): " CLAVE; echo
read -rsp "Repita la clave: " REPETIDA; echo
[ "$CLAVE" = "$REPETIDA" ] || { echo "Las claves no coinciden."; exit 1; }
[ "${#CLAVE}" -ge 12 ] || { echo "La clave tiene que tener al menos 12 caracteres."; exit 1; }
# Solo ASCII: con una ñ o una tilde, OpenSSL y Java convierten la clave distinto
# y la compilacion falla con "keystore password was incorrect" aunque sea la buena.
LC_ALL=C; [[ "$CLAVE" =~ ^[\ -~]+$ ]] || { echo "La clave no puede llevar ñ, tildes ni otros caracteres especiales. Use letras sin tilde, numeros y simbolos como # ! - _"; exit 1; }
export CLAVE

# La clave privada solo existe en claro durante estas dos lineas, dentro de una
# carpeta temporal que se borra al terminar. Rutas RELATIVAS a proposito: el
# openssl de Git Bash es un programa de Windows y no entiende rutas como /tmp.
TEMPORAL=".llave-temporal"
rm -rf "$TEMPORAL"
mkdir "$TEMPORAL"
chmod 700 "$TEMPORAL" 2>/dev/null || true # En Windows los permisos van por la carpeta del usuario.
trap 'rm -rf "$TEMPORAL"' EXIT
# MSYS_NO_PATHCONV: Git Bash convertiria "/CN=..." en una ruta de Windows.
MSYS_NO_PATHCONV=1 openssl req -x509 -newkey rsa:4096 -sha256 -days 10000 -noenc \
  -keyout "$TEMPORAL/clave.pem" -out "$TEMPORAL/cert.pem" \
  -subj "/CN=Turnos TV/O=Sistema de Turnos/C=CO" 2>/dev/null
openssl pkcs12 -export -name "$ALIAS" \
  -inkey "$TEMPORAL/clave.pem" -in "$TEMPORAL/cert.pem" \
  -out turnos-tv.p12 -passout env:CLAVE

base64 < turnos-tv.p12 | tr -d '\n' > turnos-tv.p12.base64

cat <<FIN

Listo. Se creo:
  $DESTINO/turnos-tv.p12          la llave (guarde una copia fuera de este PC)
  $DESTINO/turnos-tv.p12.base64   la misma llave en texto, para GitHub

Ahora, en GitHub: repositorio -> Settings -> Secrets and variables -> Actions
-> New repository secret, y cree estos cuatro:
  TURNOS_KEYSTORE_BASE64   el contenido de turnos-tv.p12.base64
  TURNOS_KEYSTORE_CLAVE    la clave que acaba de escribir
  TURNOS_KEY_ALIAS         $ALIAS
  TURNOS_KEY_CLAVE         la misma clave

Despues borre turnos-tv.p12.base64 (en GitHub ya queda guardado) y conserve
turnos-tv.p12 y la clave en un lugar seguro.
FIN
