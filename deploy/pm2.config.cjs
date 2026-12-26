/**
 * El Frontend de Turnetix en PM2, con el nombre `turnetix-web`:
 *   pm2 start deploy/pm2.config.cjs
 *
 * El puerto sale de PORT en `.env.local`; las demas variables las lee Next de ahi.
 * Una sola copia: los topes por IP se cuentan en la memoria del proceso.
 */
const fs = require('node:fs')
const path = require('node:path')

const carpeta = path.resolve(__dirname, '..')
const entorno = fs.readFileSync(path.join(carpeta, '.env.local'), 'utf8')
const puerto = /^PORT=["']?(\d+)/m.exec(entorno)?.[1]
if (!puerto) throw new Error('Falta PORT en .env.local (por ejemplo, PORT=3100)')

// Node propio: el de la VPS puede ser otro, y es el que usan los demas sistemas.
const nodePropio = '/opt/node24/bin/node'

module.exports = {
  apps: [
    {
      name: 'turnetix-web',
      cwd: carpeta,
      script: 'node_modules/next/dist/bin/next',
      args: `start -H 127.0.0.1 -p ${puerto} --keepAliveTimeout 65000`,
      interpreter: fs.existsSync(nodePropio) ? nodePropio : 'node',
      exec_mode: 'fork',
      instances: 1,
      restart_delay: 5000,
      env: { NODE_ENV: 'production', TZ: 'America/Bogota', PORT: puerto },
    },
  ],
}
