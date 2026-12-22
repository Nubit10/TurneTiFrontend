/** Los negocios de la plataforma (SPEC-49). TypeScript puro. */

export interface Negocio {
  id: string
  nombre: string
  codigo: string
  activo: boolean
  creadoEn: string
}

export interface DatosDelNegocioNuevo {
  nombre: string
  codigo: string
  administrador: { nombre: string; usuario: string; password: string }
}

type Objeto = Record<string, unknown>
const esObjeto = (v: unknown): v is Objeto => typeof v === 'object' && v !== null && !Array.isArray(v)

export function negociosDesdeBackend(cuerpo: unknown): Negocio[] {
  return (Array.isArray(cuerpo) ? cuerpo : []).filter(esObjeto).flatMap((n) =>
    typeof n.id === 'string' && typeof n.name === 'string'
      ? [{
          id: n.id,
          nombre: n.name,
          codigo: typeof n.code === 'string' ? n.code : '',
          activo: n.isActive !== false,
          creadoEn: typeof n.createdAt === 'string' ? n.createdAt : '',
        }]
      : [],
  )
}

const MAXIMO_CODIGO = 40

/** Un codigo valido a partir del nombre: "Clínica San José" -> "clinica-san-jose". */
export function codigoSugerido(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, MAXIMO_CODIGO)
    .replace(/-+$/, '')
}

export function cuerpoDelNegocioNuevo({ nombre, codigo, administrador }: DatosDelNegocioNuevo) {
  return {
    name: nombre.trim(),
    code: codigo.trim().toLowerCase(),
    admin: {
      fullName: administrador.nombre.trim(),
      username: administrador.usuario.trim().toLowerCase(),
      password: administrador.password,
    },
  }
}

export function filtrarNegocios(negocios: readonly Negocio[], texto: string): Negocio[] {
  const buscado = codigoSugerido(texto)
  return buscado ? negocios.filter((n) => codigoSugerido(n.nombre).includes(buscado) || n.codigo.includes(buscado)) : [...negocios]
}
