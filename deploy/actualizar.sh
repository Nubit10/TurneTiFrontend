#!/usr/bin/env bash
# Trae la ultima version del codigo y la pone en marcha. Como root:
#   bash /srv/turnos/deploy/actualizar.sh
#
# Solo el Frontend: no hay base de datos ni migraciones aqui (las tiene el
# Backend externo, ver TURNOS_API_URL). Los televisores y pantallas se
# reconectan solos en unos segundos tras el reinicio.
set -euo pipefail

APP=/srv/turnos
ENTORNO="$APP/.env.local"
RAMA=${1:-main}

[ "$(id -u)" -eq 0 ] || { echo "Ejecute como root (o con sudo)."; exit 1; }

como_turnos() {
  sudo -H -u turnos bash -c "export PATH=/opt/node24/bin:\$PATH; cd '$APP' && set -a && . '$ENTORNO' && set +a && $*"
}

echo "==> Codigo"
sudo -u turnos git -C "$APP" pull --ff-only origin "$RAMA"

echo "==> Dependencias y compilacion"
como_turnos "npm ci --no-audit --no-fund"
como_turnos "npm run build"

echo "==> Reinicio"
install -m 644 "$APP/deploy/turnos.service" /etc/systemd/system/turnos.service
systemctl daemon-reload
systemctl restart turnos
sleep 3
systemctl is-active --quiet turnos && echo "Listo: el servicio esta en marcha." || {
  echo "El servicio no arranco. Revise: journalctl -u turnos -n 50"
  exit 1
}
