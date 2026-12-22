/**
 * La configuracion del sistema, leida del Backend desde el servidor del
 * Frontend (Server Components). `GET /api/settings` exige sesion y la seccion
 * Ajustes o Pantalla: a los demas les responde 403 y usan los de fabrica.
 */
import 'server-only'
import { cache } from 'react'
import {
  URL_AJUSTES,
  URL_NOMBRES_DE_SECCIONES,
  ajustesDesdeElBackend,
  nombresDesdeElBackend,
  type AjustesDelBackend,
} from '@/lib/ajustes-del-negocio/backend'
import type { NombresSecciones } from '@/lib/permissions/nombres-secciones'
import type { ConfiguracionSistema, ModoAccesoProfesional } from '@/lib/turnos/types'
import { pedirAlBackend } from './servidor'

/**
 * Leida UNA vez por peticion aunque la pidan el marco de la pagina y la pagina
 * misma. `null` si no se pudo leer: quien la usa cae en los valores de fabrica
 * en vez de dejar la pantalla sin abrir.
 */
export const configuracionDeLaPeticion = cache(
  (): Promise<ConfiguracionSistema | null> =>
    pedirAlBackend<AjustesDelBackend>(URL_AJUSTES)
      .then(ajustesDesdeElBackend)
      .catch(() => null),
)

/**
 * Como se llama cada seccion del menu en este negocio (`GET
 * /api/settings/section-names`, cualquier cuenta del negocio): solo las
 * renombradas; las demas usan el nombre de fabrica. Leida una vez por
 * peticion, asi el menu cambia en cuanto se guarda en Ajustes. Si falla, los
 * de fabrica: renombrar no da ni quita permisos.
 */
export const nombresDeSeccionesDeLaPeticion = cache(
  (): Promise<NombresSecciones> =>
    pedirAlBackend<unknown>(URL_NOMBRES_DE_SECCIONES)
      .then(nombresDesdeElBackend)
      .catch(() => ({})),
)

/**
 * Como entran los medicos. Hoy el unico modo es `PIN` (`MODOS_ACCESO_PROFESIONAL`),
 * asi que las paginas publicas (login, /medico), que no tienen sesion para
 * leer la configuracion, lo asumen. Si el Backend agrega otro modo, debe
 * exponerlo en una lectura publica (pendiente en SPEC-03).
 */
export const MODO_ACCESO_PUBLICO: ModoAccesoProfesional = 'PIN'

export async function modoAccesoDeLaSesion(): Promise<ModoAccesoProfesional | undefined> {
  return (await configuracionDeLaPeticion())?.accesoProfesionales
}
