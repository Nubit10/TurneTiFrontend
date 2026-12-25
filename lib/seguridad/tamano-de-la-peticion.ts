/**
 * Cuanto puede pesar el cuerpo de una peticion a `/api/*` (SPEC-69).
 *
 * POR QUE. `proxy.ts` tiene que dejar pasar videos de 50 MB, y Next guarda en
 * memoria el cuerpo de lo que reenvia: con un solo tope para todo, cualquiera
 * sin sesion podia mandar 50 MB a cualquier ruta, muchas veces a la vez, y
 * dejar al servidor sin memoria. Cada ruta lleva el suyo, y los archivos solo
 * se reciben de quien tiene sesion.
 *
 * Sin dependencias de Next, para poder probarla sola.
 */
const KB = 1024
const MB = 1024 * KB

export interface TopeDelCuerpo {
  bytes: number
  /** Recibe archivos: solo con sesion. */
  esArchivo: boolean
}

/** El archivo, mas lo que ocupa la envoltura multipart. */
const ARCHIVOS: { ruta: RegExp; bytes: number }[] = [
  { ruta: /^\/api\/appointments\/import(\/preview)?$/, bytes: 11 * MB },
  { ruta: /^\/api\/brand\/logo$/, bytes: 6 * MB },
  { ruta: /^\/api\/media$/, bytes: 52 * MB },
  { ruta: /^\/api\/((doctor|platform)\/)?support(\/|$)/, bytes: 52 * MB },
]

export function topeDelCuerpo(ruta: string): TopeDelCuerpo {
  // El ingreso y la sesion: un usuario y una contrasena.
  if (ruta.startsWith('/api/auth/')) return { bytes: 64 * KB, esArchivo: false }
  const archivo = ARCHIVOS.find((a) => a.ruta.test(ruta))
  return archivo ? { bytes: archivo.bytes, esArchivo: true } : { bytes: MB, esArchivo: false }
}

export type RevisionDelCuerpo = 'cabe' | 'muy_pesado' | 'sin_tamano'

/** Se decide con lo que anuncia la peticion, antes de recibirla. */
export function revisarElCuerpo(ruta: string, cabeceras: Pick<Headers, 'get'>): RevisionDelCuerpo {
  const anunciado = cabeceras.get('content-length')
  if (anunciado === null) return cabeceras.get('transfer-encoding') ? 'sin_tamano' : 'cabe'
  const bytes = Number(anunciado)
  return Number.isFinite(bytes) && bytes <= topeDelCuerpo(ruta).bytes ? 'cabe' : 'muy_pesado'
}

/** Desde aqui un archivo pesa lo bastante para comprobar antes la sesion del medico. */
export const BYTES_QUE_PIDEN_COMPROBAR = MB

export function mensajeDeMuyPesado(ruta: string): string {
  const { bytes, esArchivo } = topeDelCuerpo(ruta)
  if (!esArchivo) return 'Se envio demasiada informacion de una vez.'
  return `El archivo es demasiado grande. Puede pesar hasta ${Math.floor((bytes / MB) * 0.97)} MB.`
}
