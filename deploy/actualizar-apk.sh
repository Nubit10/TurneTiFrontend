#!/usr/bin/env bash
# Publica en la VPS la ultima APK de Turnetix TV compilada por GitHub Actions,
# con UN SOLO COMANDO. Como root:
#   sudo bash deploy/actualizar-apk.sh <.env del Backend> <servicio del Backend>           (la ultima firmada)
#   sudo bash deploy/actualizar-apk.sh <.env del Backend> <servicio del Backend> tv-107    (una en concreto)
#
# Baja turnos-tv.apk y turnos-tv.json del GitHub Release y se los pasa a
# deploy/publicar-apk.sh, que la deja en la direccion fija de Downloader
# (https://DOMINIO/descargas/turnos-tv.apk) y anota la version en el Backend,
# para el aviso de "Hay una version nueva" de los televisores.
#
# Variables de entorno (NUNCA escritas en el repositorio):
#   TURNOS_REPO          dueño/repositorio en GitHub. Por defecto, el del
#                        "origin" de esta carpeta.
#   TURNOS_GITHUB_TOKEN  solo si el repositorio es privado: un token de solo
#                        lectura (fine-grained, permiso "Contents: Read").
#                        Sin escribirlo en la linea de comandos (queda en el
#                        historial y en `ps`):
#                          read -rs TURNOS_GITHUB_TOKEN; export TURNOS_GITHUB_TOKEN
#                          sudo --preserve-env=TURNOS_GITHUB_TOKEN bash actualizar-apk.sh <.env del Backend> <servicio del Backend>
set -euo pipefail

APP=$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)
ENTORNO_BACKEND=${1:-}
SERVICIO_BACKEND=${2:-}
ETIQUETA=${3:-latest}
API=https://api.github.com

# Se comprueba antes de descargar nada; lo demas lo valida publicar-apk.sh.
[ -f "$ENTORNO_BACKEND" ] && [ -n "$SERVICIO_BACKEND" ] || {
  echo "Uso: $0 <.env del Backend> <servicio del Backend> [latest|tv-<numero>]"
  echo "Ej.: $0 /srv/backend/.env backend"
  exit 1
}
# La etiqueta va dentro de la URL de la API: solo las que crea el workflow.
[[ "$ETIQUETA" =~ ^(latest|tv-[0-9]+)$ ]] || { echo "Etiqueta invalida: use latest o tv-<numero> (ej. tv-107)."; exit 1; }

[ "$(id -u)" -eq 0 ] || { echo "Ejecute como root (o con sudo)."; exit 1; }
command -v curl >/dev/null || { echo "Falta curl."; exit 1; }
command -v node >/dev/null || { echo "Falta node."; exit 1; }

repositorio() {
  if [ -n "${TURNOS_REPO:-}" ]; then echo "$TURNOS_REPO"; return; fi
  git -C "$APP" config --get remote.origin.url | sed -E 's#^(https://github.com/|git@github.com:)##; s#\.git$##'
}

pedir() {
  local url=$1 tipo=$2
  local cabeceras=(-H "Accept: $tipo" -H "X-GitHub-Api-Version: 2022-11-28")
  if [ -z "${TURNOS_GITHUB_TOKEN:-}" ]; then
    curl -fsSL --retry 3 "${cabeceras[@]}" "$url"
    return
  fi
  # La cabecera con el token entra por la entrada estandar (printf es interno
  # de bash): no aparece en `ps` ni en /proc/<pid>/cmdline de curl.
  printf 'Authorization: Bearer %s\n' "$TURNOS_GITHUB_TOKEN" | curl -fsSL --retry 3 "${cabeceras[@]}" -H @- "$url"
}

# El id del archivo `nombre` dentro del release (JSON por la entrada estandar).
id_del_archivo() {
  node -e '
    let texto = ""
    process.stdin.on("data", (t) => (texto += t)).on("end", () => {
      const release = JSON.parse(texto)
      const archivo = (release.assets || []).find((a) => a.name === process.argv[1])
      if (!archivo) process.exit(2)
      process.stdout.write(String(archivo.id))
    })' "$1"
}

REPO=$(repositorio)
[[ "$REPO" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || { echo "No se pudo saber el repositorio. Use TURNOS_REPO=dueño/repo."; exit 1; }

if [ "$ETIQUETA" = "latest" ]; then RUTA="releases/latest"; else RUTA="releases/tags/$ETIQUETA"; fi
echo "==> Buscando la APK en $REPO ($ETIQUETA)"
RELEASE=$(pedir "$API/repos/$REPO/$RUTA" application/vnd.github+json) || {
  echo "No se encontro el release. Si el repositorio es privado, defina TURNOS_GITHUB_TOKEN."; exit 1;
}

TEMPORAL=$(mktemp -d)
trap 'rm -rf "$TEMPORAL"' EXIT
for archivo in turnos-tv.apk turnos-tv.json; do
  ID=$(printf '%s' "$RELEASE" | id_del_archivo "$archivo") || { echo "El release no trae $archivo."; exit 1; }
  pedir "$API/repos/$REPO/releases/assets/$ID" application/octet-stream > "$TEMPORAL/$archivo"
done

leer() { node -e 'const v = require(process.argv[1]); process.stdout.write(String(v[process.argv[2]] ?? ""))' "$TEMPORAL/turnos-tv.json" "$1"; }
CODIGO=$(leer versionCode)
VERSION=$(leer versionName)
FIRMA=$(leer firma)

# Una APK de PRUEBA no se instala encima de la firmada: obligaria a desinstalar
# en cada televisor.
[ "$FIRMA" = "firmada" ] || { echo "La APK $VERSION tiene firma de PRUEBA: no se publica."; exit 1; }

bash "$APP/deploy/publicar-apk.sh" "$TEMPORAL/turnos-tv.apk" "$CODIGO" "$VERSION" "$ENTORNO_BACKEND" "$SERVICIO_BACKEND"
