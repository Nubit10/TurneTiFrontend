#!/usr/bin/env bash
# Trae la ultima version del Frontend de Turnetix y la pone en marcha:
#   bash deploy/actualizar.sh
#
# Solo reinicia `turnetix-web`. Los televisores se reconectan solos en segundos.
set -euo pipefail

# Dentro de una funcion: `git pull` puede cambiar este mismo archivo mientras corre.
principal() {
  cd "$(dirname "$(readlink -f "$0")")/.."
  export PATH="/opt/node24/bin:$PATH"

  echo "==> Codigo"
  git pull --ff-only
  echo "==> Dependencias y compilacion"
  nice -n 19 npm ci --no-audit --no-fund
  nice -n 19 npm run build
  echo "==> Reinicio"
  pm2 startOrRestart deploy/pm2.config.cjs --update-env

  local puerto
  puerto=$(sed -n 's/^PORT=//p' .env.local | tail -n 1 | tr -d "\"'\r ")
  for _ in $(seq 1 30); do
    if curl -fsS -o /dev/null --max-time 3 "http://127.0.0.1:$puerto/auth/login"; then
      echo "Listo: el Frontend esta en marcha."
      return
    fi
    sleep 1
  done
  echo "El Frontend no contesta. Revise: pm2 logs turnetix-web --lines 50"
  return 1
}
principal "$@"
exit
