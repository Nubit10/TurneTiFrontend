/**
 * El indice y el buscador de la guia para desarrolladores (`/desarrolladores`,
 * SPEC-37). TypeScript puro.
 *
 * La parte fija (primeros pasos, conceptos, recibir eventos, referencia) se
 * lee aunque el servidor no responda; los comandos y los eventos salen del
 * manifiesto, uno por uno, para que cada uno tenga su enlace en el indice.
 */
import type { Manifiesto } from '@/lib/contratos/integraciones'
import { ancla, separarRest } from './manifiesto'

export interface EntradaDelIndice {
  id: string
  titulo: string
  /** Metodo HTTP de un comando ("PUT"), para su etiqueta de color. */
  metodo?: string
  /** Texto de apoyo para el buscador (descripcion del comando o evento). */
  detalle?: string
  /** Letra fija (nombres de comandos y eventos). */
  mono?: boolean
}

export interface GrupoDelIndice {
  id: string
  titulo: string
  entradas: EntradaDelIndice[]
  /** Grupos largos (comandos, eventos): se pliegan en el indice. */
  plegable?: boolean
}

export function indiceDeLaGuia(m: Manifiesto | null): GrupoDelIndice[] {
  const comandos: EntradaDelIndice[] = (m?.commands ?? []).map((c) => ({
    id: ancla('comandos', c.type),
    titulo: c.type,
    metodo: separarRest(c.rest)?.metodo ?? 'WS',
    detalle: [c.description, c.rest].filter(Boolean).join(' · '),
    mono: true,
  }))
  const eventos: EntradaDelIndice[] = (m?.events ?? []).map((e) => ({ id: ancla('eventos', e.type), titulo: e.type, detalle: e.when, mono: true }))
  return [
    {
      id: 'primeros-pasos',
      titulo: 'Primeros pasos',
      entradas: [
        { id: 'inicio', titulo: 'Introducción', detalle: 'qué es, qué necesitamos de su sistema, privacidad' },
        { id: 'como-funciona', titulo: 'Cómo funciona', detalle: 'agenda, llegada, avisos' },
        { id: 'inicio-rapido', titulo: 'Inicio rápido', detalle: 'llave, .env, probar /me' },
        { id: 'vias', titulo: 'Elija su vía', detalle: 'REST, webhook, WebSocket, consulta' },
      ],
    },
    {
      id: 'conceptos',
      titulo: 'Conceptos',
      entradas: [
        { id: 'autenticacion', titulo: 'Autenticación', detalle: 'llave Bearer, firma HMAC, secreto' },
        { id: 'sobre', titulo: 'El sobre', detalle: 'id, type, data, ok, status, error, idempotencia' },
        { id: 'permisos', titulo: 'Permisos', detalle: 'scopes de la llave' },
      ],
    },
    { id: 'comandos', titulo: 'Comandos', entradas: [{ id: 'comandos', titulo: 'Resumen', detalle: 'todos los comandos' }, ...comandos], plegable: true },
    { id: 'eventos', titulo: 'Eventos', entradas: [{ id: 'eventos', titulo: 'Resumen', detalle: 'todos los eventos' }, ...eventos], plegable: true },
    {
      id: 'recibir',
      titulo: 'Recibir eventos',
      entradas: [
        { id: 'recibir-webhook', titulo: 'Webhook saliente', detalle: 'firma, reintentos, cabeceras' },
        { id: 'recibir-websocket', titulo: 'WebSocket', detalle: 'auth, after, códigos de cierre' },
        { id: 'recibir-consulta', titulo: 'Consulta de eventos', detalle: 'GET /events, cursor' },
      ],
    },
    {
      id: 'referencia-grupo',
      titulo: 'Referencia',
      entradas: [
        { id: 'errores', titulo: 'Errores', detalle: 'códigos y HTTP' },
        { id: 'limites', titulo: 'Límites', detalle: 'peticiones por minuto, lotes, retención' },
        { id: 'reglas', titulo: 'Reglas importantes' },
        { id: 'referencia', titulo: 'OpenAPI y Swagger', detalle: 'descargar, Postman' },
      ],
    },
  ]
}

/** Todas las entradas en orden, con el grupo al que pertenecen. */
export function entradasDelIndice(grupos: readonly GrupoDelIndice[]): Array<EntradaDelIndice & { grupo: string }> {
  return grupos.flatMap((g) => g.entradas.map((e) => ({ ...e, grupo: g.titulo })))
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/**
 * Busca en el indice sin importar tildes ni mayusculas. Las coincidencias en el
 * titulo van antes que las del detalle. Vacio = todo.
 */
export function buscarEnIndice(grupos: readonly GrupoDelIndice[], consulta: string): Array<EntradaDelIndice & { grupo: string }> {
  const todas = entradasDelIndice(grupos)
  const palabras = sinTildes(consulta).split(/\s+/).filter(Boolean)
  if (!palabras.length) return todas
  const puntaje = (e: EntradaDelIndice & { grupo: string }) => {
    const titulo = sinTildes(e.titulo)
    const resto = sinTildes(`${e.grupo} ${e.detalle ?? ''} ${e.metodo ?? ''}`)
    let total = 0
    for (const p of palabras) {
      if (titulo.includes(p)) total += titulo.startsWith(p) ? 3 : 2
      else if (resto.includes(p)) total += 1
      else return 0
    }
    return total
  }
  return todas
    .map((e, i) => ({ e, i, p: puntaje(e) }))
    .filter((x) => x.p > 0)
    .sort((a, b) => b.p - a.p || a.i - b.i)
    .map((x) => x.e)
}

export interface CampoDelEjemplo {
  /** "patient.document": la ruta del campo dentro de `data`. */
  campo: string
  tipo: 'texto' | 'número' | 'sí/no' | 'lista' | 'objeto' | 'vacío'
  ejemplo: string
}

/**
 * Los campos de un ejemplo (`data` de un comando o evento), aplanados con su
 * tipo, para la tabla "Campos". Las listas muestran el primer elemento con `[]`.
 */
export function camposDelEjemplo(valor: unknown, prefijo = ''): CampoDelEjemplo[] {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return []
  const campos: CampoDelEjemplo[] = []
  for (const [clave, v] of Object.entries(valor as Record<string, unknown>)) {
    const campo = prefijo ? `${prefijo}.${clave}` : clave
    if (Array.isArray(v)) {
      const primero = v[0]
      campos.push({ campo, tipo: 'lista', ejemplo: v.length ? `${v.length} elemento${v.length === 1 ? '' : 's'}` : 'vacía' })
      if (typeof primero === 'object' && primero !== null && !Array.isArray(primero)) campos.push(...camposDelEjemplo(primero, `${campo}[]`))
    } else if (typeof v === 'object' && v !== null) {
      campos.push({ campo, tipo: 'objeto', ejemplo: '' })
      campos.push(...camposDelEjemplo(v, campo))
    } else {
      campos.push({ campo, tipo: tipoDe(v), ejemplo: v === null || v === undefined ? 'null' : String(v) })
    }
  }
  return campos
}

function tipoDe(v: unknown): CampoDelEjemplo['tipo'] {
  if (typeof v === 'string') return 'texto'
  if (typeof v === 'number') return 'número'
  if (typeof v === 'boolean') return 'sí/no'
  return 'vacío'
}
