/**
 * Las cuatro cifras de la cabecera de Profesionales, Consultorios y Servicios.
 *
 * Se cuentan siempre sobre el catalogo COMPLETO, no sobre lo que la tabla deja
 * ver con sus filtros: la cabecera responde "como esta el hospital hoy", y esa
 * respuesta no puede cambiar porque alguien escribio en el buscador.
 *
 * "Con agenda" no mira el interruptor: un consultorio apagado que todavia tiene
 * citas cargadas para hoy sigue teniendolas, y esconderlo seria mentir sobre
 * el dia. "Sin agenda" si exige estar activo: es lo que existe y hoy no tiene
 * citas. Lo que atiende por orden de llegada no lleva citas nunca: contarlo
 * ahi haria creer que hoy no trabaja (SPEC-54).
 */

export type ResumenCatalogo = {
  total: number
  conAgenda: number
  sinAgenda: number
  inactivos: number
}

type ElementoDeCatalogo = { activo: boolean }

export function resumirCatalogo<T extends ElementoDeCatalogo>(
  elementos: readonly T[],
  tieneAgenda: (elemento: T) => boolean,
  llevaCitas: (elemento: T) => boolean = () => true,
): ResumenCatalogo {
  return {
    total: elementos.length,
    conAgenda: elementos.filter(tieneAgenda).length,
    sinAgenda: elementos.filter((e) => e.activo && llevaCitas(e) && !tieneAgenda(e)).length,
    inactivos: elementos.filter((e) => !e.activo).length,
  }
}
